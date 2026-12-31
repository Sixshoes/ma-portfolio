'use client';

import { useState, useEffect, useMemo, useCallback, useDeferredValue, startTransition } from 'react';
import {
  Publication,
  computeHIndex,
  getPublicationKey,
} from '@/lib/publications';
import { computeFeaturedPublications } from '@/lib/publicationDisplay';
import {
  getResearchDomainById,
  publicationMatchesDomain,
} from '@/lib/researchDomains';
import {
  fetchPapersFromRemote,
  readCachedPapers,
  writeCachedPapers,
} from '@/lib/papersCache';

/** Filter union type for type safety */
export type PubFilter = 'All' | 'Selected' | (string & {});
export type PubSort = 'newest' | 'citations' | 'starred';
export type PubViewMode = 'card' | 'compact';

const PUB_PAGE_DESKTOP = 10;
const PUB_PAGE_MOBILE = 6;
const PUB_PAGE_COMPACT = 30;

function buildDatasetSignature(list: Publication[]): string {
  const totalCitations = list.reduce((sum, p) => sum + p.citations, 0);
  const firstKey = list[0] ? getPublicationKey(list[0], 0) : '';
  const lastKey = list[list.length - 1] ? getPublicationKey(list[list.length - 1], list.length - 1) : '';
  return `${list.length}:${totalCitations}:${firstKey}:${lastKey}`;
}

/**
 * Encapsulates publication data fetching (ISR + SWR no-cache revalidation),
 * local caching, sorting, filtering, keyword search, view mode, and pagination logic.
 */
export function usePublications(
  isMobile: boolean,
  initialPublications?: Publication[] | null,
) {
  const hasInitial = Array.isArray(initialPublications) && initialPublications.length > 0;
  const [pubFilter, setPubFilter] = useState<PubFilter>('All');
  const [pubSort, setPubSort] = useState<PubSort>('newest');
  const [correspondingOnly, setCorrespondingOnly] = useState(false);
  const [activeDomainId, setActiveDomainId] = useState<string | null>(null);
  const [selectedJournal, setSelectedJournal] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<PubViewMode>('card');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PUB_PAGE_DESKTOP);
  const [urlHydrated, setUrlHydrated] = useState(false);
  const [publications, setPublications] = useState<Publication[]>(
    () => (hasInitial ? initialPublications : []),
  );
  const [isLoading, setIsLoading] = useState(!hasInitial);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isUsingFallback, setIsUsingFallback] = useState(false);

  // 初次掛載從網址列查詢參數還原篩選、搜尋、排序與檢視模式，支援重整與連結分享
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const yearParam = params.get('year');
    if (yearParam === 'Selected' || (yearParam && /^\d{4}$/.test(yearParam))) {
      setPubFilter(yearParam);
    }
    const domainParam = params.get('domain');
    if (domainParam && getResearchDomainById(domainParam)) {
      setActiveDomainId(domainParam);
    }
    const journalParam = params.get('journal');
    if (journalParam && journalParam.trim()) {
      setSelectedJournal(journalParam.trim());
    }
    const qParam = params.get('q');
    if (qParam && qParam.trim()) {
      setSearchQuery(qParam);
    }
    const sortParam = params.get('sort');
    if (sortParam === 'citations' || sortParam === 'starred' || sortParam === 'newest') {
      setPubSort(sortParam);
    }
    const corrParam = params.get('corr');
    if (corrParam === '1' || corrParam === 'true') {
      setCorrespondingOnly(true);
    }
    const viewParam = params.get('view');
    if (viewParam === 'compact') {
      setViewMode('compact');
      setVisibleCount((prev) => Math.max(prev, PUB_PAGE_COMPACT));
    } else if (viewParam === 'card') {
      setViewMode('card');
    }
    setUrlHydrated(true);
  }, []);

  // 將非預設篩選條件同步回網址列查詢參數（保留其他參數如 about 與 hash）
  useEffect(() => {
    if (!urlHydrated) return;
    const params = new URLSearchParams(window.location.search);

    if (pubFilter !== 'All') params.set('year', pubFilter);
    else params.delete('year');

    if (activeDomainId) params.set('domain', activeDomainId);
    else params.delete('domain');

    if (selectedJournal) params.set('journal', selectedJournal);
    else params.delete('journal');

    const trimmedQ = searchQuery.trim();
    if (trimmedQ) params.set('q', trimmedQ);
    else params.delete('q');

    if (pubSort !== 'newest') params.set('sort', pubSort);
    else params.delete('sort');

    if (correspondingOnly) params.set('corr', '1');
    else params.delete('corr');

    if (viewMode !== 'card') params.set('view', viewMode);
    else params.delete('view');

    const nextQs = params.toString();
    const curQs = window.location.search.replace(/^\?/, '');
    if (nextQs === curQs) return undefined;

    const timerId = window.setTimeout(() => {
      const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
    }, 280);
    return () => window.clearTimeout(timerId);
  }, [
    urlHydrated,
    pubFilter,
    activeDomainId,
    selectedJournal,
    searchQuery,
    pubSort,
    correspondingOnly,
    viewMode,
  ]);

  const pageSize =
    viewMode === 'compact'
      ? PUB_PAGE_COMPACT
      : isMobile
        ? PUB_PAGE_MOBILE
        : PUB_PAGE_DESKTOP;

  // 僅於需要放大時擴充顯示筆數，避免桌機掛載 10→6→10 閃動或旋轉螢幕重置已載入分頁
  useEffect(() => {
    setVisibleCount((prev) => Math.max(prev, pageSize));
  }, [pageSize]);

  // 同步伺服器刷新之 initialPublications 或還原本地快取（序列化寫入延後至瀏覽器閒置期，避免阻塞水合）
  useEffect(() => {
    if (hasInitial) {
      setPublications((prev) => (prev === initialPublications ? prev : initialPublications));
      setIsUsingFallback(false);
      setIsLoading(false);

      const write = () => writeCachedPapers(initialPublications);
      if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        const idleId = window.requestIdleCallback(write, { timeout: 2500 });
        return () => window.cancelIdleCallback(idleId);
      }
      const timerId = globalThis.setTimeout(write, 1500);
      return () => globalThis.clearTimeout(timerId);
    }
    const cached = readCachedPapers();
    if (cached && cached.length > 0) {
      setPublications(cached);
      setIsLoading(false);
    }
    return undefined;
  }, [hasInitial, initialPublications]);

  // SSR 已注入非空 initialPublications 時，直接信任 On-Demand ISR 最新輸出，不再於掛載時重複全量拉取
  useEffect(() => {
    if (hasInitial) return;

    const controller = new AbortController();
    let cancelled = false;

    const loadPublications = async () => {
      try {
        const fresh = await fetchPapersFromRemote(controller.signal);
        if (cancelled) return;

        writeCachedPapers(fresh);
        startTransition(() => {
          setPublications((prev) =>
            prev.length > 0 && buildDatasetSignature(prev) === buildDatasetSignature(fresh)
              ? prev
              : fresh,
          );
          setIsUsingFallback(false);
          setIsLoading(false);
        });
        return;
      } catch (err) {
        if (cancelled || controller.signal.aborted) return;
        console.warn('Fetch publications failed, using cache/fallback:', err);

        const cached = readCachedPapers();
        if (cached && cached.length > 0) {
          startTransition(() => {
            setPublications(cached);
            setIsUsingFallback(false);
            setIsLoading(false);
          });
          return;
        }

        try {
          const localData = await import('@/lib/publications');
          if (cancelled) return;
          startTransition(() => {
            setPublications(localData.publications);
            setIsUsingFallback(true);
            setIsLoading(false);
          });
          return;
        } catch {
          /* final fallback: empty list */
        }
      }

      if (!cancelled) setIsLoading(false);
    };

    void loadPublications();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hasInitial]);

  const retryFetchPublications = useCallback(async () => {
    setIsRetrying(true);
    try {
      const fresh = await fetchPapersFromRemote();
      if (fresh.length > 0) {
        writeCachedPapers(fresh);
        startTransition(() => {
          setPublications(fresh);
          setIsUsingFallback(false);
          setIsLoading(false);
        });
      }
    } catch (err) {
      console.warn('Retry fetch publications failed:', err);
    } finally {
      setIsRetrying(false);
    }
  }, []);

  // 離線退回備援清單時，監聽網路恢復事件以實踐自動重試同步
  useEffect(() => {
    if (!isUsingFallback) return;
    const onOnline = () => {
      void retryFetchPublications();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [isUsingFallback, retryFetchPublications]);

  // Derived data — filter out invalid/0 years
  const uniqueYears = useMemo(
    () =>
      Array.from(
        new Set(
          publications
            .map((p) => p.year)
            .filter((y) => Number.isFinite(y) && y >= 1900)
            .map((y) => String(y)),
        ),
      ).sort((a, b) => Number(b) - Number(a)),
    [publications],
  );

  const sortedPublications = useMemo(() => {
    const result = [...publications];
    result.sort((a, b) => {
      if (pubSort === 'citations') {
        if (b.citations !== a.citations) return b.citations - a.citations;
        if (b.year !== a.year) return b.year - a.year;
        return a.title.localeCompare(b.title);
      }
      if (pubSort === 'starred') {
        if (a.is_star === '是' && b.is_star !== '是') return -1;
        if (a.is_star !== '是' && b.is_star === '是') return 1;
        if (b.year !== a.year) return b.year - a.year;
        return b.citations - a.citations;
      }
      // Default: 'newest' — 讓訪客第一眼就能看到最新年度發表
      if (b.year !== a.year) return b.year - a.year;
      if (a.is_star === '是' && b.is_star !== '是') return -1;
      if (a.is_star !== '是' && b.is_star === '是') return 1;
      return b.citations - a.citations;
    });
    return result;
  }, [publications, pubSort]);

  const searchIndexMap = useMemo(() => {
    const map = new Map<Publication, string>();
    for (const p of publications) {
      map.set(p, `${p.title} ${p.journal} ${p.year} ${p.authors ?? ''} ${p.doi}`.toLowerCase());
    }
    return map;
  }, [publications]);

  const deferredSearchQuery = useDeferredValue(searchQuery);
  const normalizedQuery = deferredSearchQuery.trim().toLowerCase();
  const activeDomain = useMemo(() => getResearchDomainById(activeDomainId), [activeDomainId]);

  const filteredPublications = useMemo(() => {
    let list = sortedPublications;
    if (pubFilter === 'Selected') {
      list = list.filter((p) => p.citations >= 50);
    } else if (pubFilter !== 'All') {
      list = list.filter((p) => String(p.year) === pubFilter);
    }

    if (correspondingOnly) {
      list = list.filter((p) => p.is_star === '是');
    }

    if (activeDomain) {
      list = list.filter((p) => publicationMatchesDomain(p, activeDomain));
    }

    if (selectedJournal) {
      list = list.filter((p) => p.journal.trim() === selectedJournal);
    }

    if (normalizedQuery) {
      const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);
      list = list.filter((p) => {
        const haystack = searchIndexMap.get(p) ?? '';
        return queryTokens.every((tok) => haystack.includes(tok));
      });
    }
    return list;
  }, [
    pubFilter,
    correspondingOnly,
    activeDomain,
    selectedJournal,
    normalizedQuery,
    searchIndexMap,
    sortedPublications,
  ]);

  // 僅在未套用篩選、最新排序且圖卡模式下顯示置頂代表作，確保依引用排序與精簡條列全數統一
  const isDefaultAllView =
    pubFilter === 'All' &&
    normalizedQuery === '' &&
    !correspondingOnly &&
    activeDomainId === null &&
    selectedJournal === null;
  const showFeaturedSpotlight = isDefaultAllView && pubSort === 'newest' && viewMode === 'card';

  const featuredPublications = useMemo(
    () => (showFeaturedSpotlight ? computeFeaturedPublications(publications, 3) : []),
    [showFeaturedSpotlight, publications],
  );

  const featuredKeys = useMemo(
    () => new Set(featuredPublications.map((p) => getPublicationKey(p))),
    [featuredPublications],
  );

  const publicationsRows = useMemo(
    () =>
      showFeaturedSpotlight
        ? filteredPublications.filter((p) => !featuredKeys.has(getPublicationKey(p)))
        : filteredPublications,
    [showFeaturedSpotlight, filteredPublications, featuredKeys],
  );

  const visiblePublications = useMemo(
    () => publicationsRows.slice(0, visibleCount),
    [publicationsRows, visibleCount],
  );

  // 進入本地精選 10 篇 fallback 時，不應把總論文數降成 10 篇誤導訪客
  const hasFullMetrics = !isUsingFallback && publications.length > 0;
  const { totalPubs, totalCitations, hIndexValue } = useMemo<{
    totalPubs: number | string;
    totalCitations: number | string;
    hIndexValue: number | string;
  }>(() => {
    if (!hasFullMetrics) {
      return { totalPubs: '200+', totalCitations: '8,000+', hIndexValue: '52' };
    }
    return {
      totalPubs: publications.length,
      totalCitations: publications.reduce((sum, p) => sum + p.citations, 0),
      hIndexValue: computeHIndex(publications),
    };
  }, [hasFullMetrics, publications]);

  const handlePubFilterChange = useCallback(
    (value: string) => {
      startTransition(() => {
        setPubFilter(value as PubFilter);
        setVisibleCount(pageSize);
      });
    },
    [pageSize],
  );

  const handlePubSortChange = useCallback(
    (value: PubSort) => {
      startTransition(() => {
        setPubSort(value);
        setVisibleCount(pageSize);
      });
    },
    [pageSize],
  );

  const handleCorrespondingToggle = useCallback(() => {
    startTransition(() => {
      setCorrespondingOnly((prev) => !prev);
      setVisibleCount(pageSize);
    });
  }, [pageSize]);

  const handleViewModeChange = useCallback(
    (mode: PubViewMode) => {
      startTransition(() => {
        setViewMode(mode);
        setVisibleCount(
          mode === 'compact' ? PUB_PAGE_COMPACT : isMobile ? PUB_PAGE_MOBILE : PUB_PAGE_DESKTOP,
        );
      });
    },
    [isMobile],
  );

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchQuery(value);
      setVisibleCount(pageSize);
    },
    [pageSize],
  );

  const handleDomainFilterChange = useCallback(
    (domainId: string | null) => {
      startTransition(() => {
        setActiveDomainId(domainId);
        if (domainId !== null) {
          setPubFilter('All');
          setSelectedJournal(null);
          setCorrespondingOnly(false);
          setSearchQuery('');
        }
        setVisibleCount(pageSize);
      });
    },
    [pageSize],
  );

  const handleJournalFilterChange = useCallback(
    (journal: string | null) => {
      startTransition(() => {
        setSelectedJournal(journal);
        setVisibleCount(pageSize);
      });
    },
    [pageSize],
  );

  /** 由歷年長條圖點擊指定年份時保留既有條件疊加，僅重設全部按鈕清空 */
  const handleTimelineYearSelect = useCallback(
    (yearOrAll: string) => {
      startTransition(() => {
        setPubFilter(yearOrAll as PubFilter);
        setVisibleCount(pageSize);
      });
    },
    [pageSize],
  );

  const handleKeywordQuickFilter = useCallback(
    (keyword: string) => {
      startTransition(() => {
        setActiveDomainId(null);
        setSelectedJournal(null);
        setCorrespondingOnly(false);
        setPubFilter('All');
        setSearchQuery(keyword);
        setVisibleCount(pageSize);
      });
    },
    [pageSize],
  );

  const handleResetAllFilters = useCallback(() => {
    startTransition(() => {
      setPubFilter('All');
      setCorrespondingOnly(false);
      setActiveDomainId(null);
      setSelectedJournal(null);
      setSearchQuery('');
      setVisibleCount(pageSize);
    });
  }, [pageSize]);

  const handleLoadMore = useCallback(() => {
    startTransition(() => {
      setVisibleCount((prev) => prev + pageSize);
    });
  }, [pageSize]);

  const handleShowAllCompact = useCallback(() => {
    startTransition(() => {
      setViewMode('compact');
      setVisibleCount((prev) => Math.max(prev, publications.length, PUB_PAGE_COMPACT));
    });
  }, [publications.length]);

  return {
    allPublications: publications,
    pubFilter,
    pubSort,
    correspondingOnly,
    activeDomainId,
    selectedJournal,
    viewMode,
    searchQuery,
    uniqueYears,
    isLoading,
    isRetrying,
    isUsingFallback,
    featuredPublications,
    visiblePublications,
    filteredPublications,
    publicationsRows,
    totalPubs,
    totalCitations,
    hIndexValue,
    handlePubFilterChange,
    handlePubSortChange,
    handleCorrespondingToggle,
    handleDomainFilterChange,
    handleJournalFilterChange,
    handleTimelineYearSelect,
    handleKeywordQuickFilter,
    handleResetAllFilters,
    handleViewModeChange,
    handleSearchChange,
    handleLoadMore,
    handleShowAllCompact,
    retryFetchPublications,
  };
}
