'use client';

import React, { memo, useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'motion/react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  Filter,
  Search,
  X,
  ZoomIn,
} from 'lucide-react';
import { Publication, getPublicationKey } from '@/lib/publications';
import type { PublicationsText } from '@/lib/i18n';
import type { PubSort, PubViewMode } from '@/hooks/usePublications';
import {
  formatBibTeXString,
  formatCitationString,
  parseTakeawayLines,
  splitAuthorsHighlighted,
} from '@/lib/publicationDisplay';
import { getResearchDomainById } from '@/lib/researchDomains';
import { copyTextToClipboard } from '@/lib/clientUtils';
import { EDITORIAL_EASE, InkRule } from '@/app/components/EditorialMotion';
import {
  FigureLightboxModal,
  type FigureLightboxPayload,
} from '@/app/components/FigureLightboxModal';
import { TopJournalsChart } from '@/app/components/TopJournalsChart';
import { useRenderProfiler } from './useRenderProfiler';
import { uiTokens } from './uiTokens';
import { PublicationLazyImage } from './PublicationLazyImage';
import { PublicationTimelineChart } from './PublicationTimelineChart';

type Lang = 'en' | 'zh';
type CitationFormat = 'apa' | 'bibtex';
type CopiedState = { key: string; format: CitationFormat } | null;
type LightboxState = FigureLightboxPayload | null;

type PublicationsSectionProps = {
  pubsText: PublicationsText;
  lang: Lang;
  serverYear?: number;
  allPublications: Publication[];
  pubFilter: string;
  pubSort: PubSort;
  correspondingOnly: boolean;
  activeDomainId: string | null;
  selectedJournal: string | null;
  viewMode: PubViewMode;
  searchQuery: string;
  uniqueYears: string[];
  isLoading: boolean;
  isRetrying?: boolean;
  isUsingFallback: boolean;
  featuredPublications: Publication[];
  visiblePublications: Publication[];
  filteredCount: number;
  listRowCount: number;
  listAllInFeatured: boolean;
  isMobile: boolean;
  prefersReducedMotion: boolean | null;
  filterJumpSeq: number;
  onFilterChange: (value: string) => void;
  onSortChange: (value: PubSort) => void;
  onCorrespondingToggle: () => void;
  onClearDomainFilter: () => void;
  onSelectJournal: (journal: string | null) => void;
  onSelectTimelineYear: (yearOrAll: string) => void;
  onResetAllFilters: () => void;
  onJumpToList: () => void;
  onJumpToCharts: () => void;
  onViewModeChange: (mode: PubViewMode) => void;
  onSearchChange: (value: string) => void;
  onLoadMore: () => void;
  onShowAllCompact?: () => void;
  onRetryPublications?: () => void;
};

function getLinkDisplay(url: string, pubsText: PublicationsText): string {
  if (!url) return '';
  if (url.includes('doi.org/')) return url.split('doi.org/')[1];
  if (url.includes('scholar.google')) return pubsText.scholar;
  if (url.includes('researchgate.net')) return pubsText.researchGate;
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return pubsText.linkFallback;
  }
}

function resolveGraphicalAbstractUrl(pub: Publication): string {
  const cover = pub.cover_url?.trim() ?? '';
  if (!cover) return '';
  const journalCover = pub.file_img?.trim() ?? '';
  if (journalCover && cover === journalCover) {
    if (
      /(?:cov\d+h|largecover|CoverIssue|\/X\d{7,8}\.(?:jpg|gif|png)|cover\.gif|cover-image|_cover|SiteBuilderAssets\/Live\/Images)/i.test(
        cover,
      )
    ) {
      return '';
    }
  }
  return cover;
}

type PublicationRowProps = {
  pub: Publication;
  pubKey: string;
  pubsText: PublicationsText;
  lang: Lang;
  isMobile: boolean;
  litePub: boolean;
  featuredRank?: number;
  index: number;
  locale: string;
  currentYear: number;
  expandedKey: string | null;
  copiedState: CopiedState;
  onToggleAbstract: (key: string) => void;
  onCopyCitation: (key: string, pub: Publication, format: CitationFormat) => void;
  onOpenLightbox: (payload: NonNullable<LightboxState>) => void;
};

/** 溫潤圓角學報書目列（閱讀聚光燈、APA/BibTeX 雙制複製與圓角摘要圖燈箱） */
const PublicationJournalRow = memo(function PublicationJournalRow({
  pub,
  pubKey,
  pubsText,
  lang,
  isMobile,
  litePub,
  featuredRank,
  index,
  locale,
  currentYear,
  expandedKey,
  copiedState,
  onToggleAbstract,
  onCopyCitation,
  onOpenLightbox,
}: PublicationRowProps) {
  const figureUrl = resolveGraphicalAbstractUrl(pub);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const showFigure = Boolean(figureUrl) && failedUrl !== figureUrl;
  const isFigureLoaded = Boolean(figureUrl) && loadedUrl === figureUrl;

  const takeawayLines = parseTakeawayLines(pub.takeaway);
  const expanded = expandedKey === pubKey;
  const isApaCopied = copiedState?.key === pubKey && copiedState.format === 'apa';
  const isBibCopied = copiedState?.key === pubKey && copiedState.format === 'bibtex';
  const hasAbstractBody = !!pub.abstract_excerpt?.trim();
  const isInPress = pub.year > currentYear;
  // 每頁僅渲染 6–10 篇，當頁縮圖一律提前預載以避免快速捲動時出現空白框
  const eagerMain = index < (isMobile ? 9 : 15);
  const altmetricHref = pub.altmetric_id
    ? `https://www.altmetric.com/details.php?doi=${encodeURIComponent(pub.altmetric_id)}`
    : null;
  const isZh = lang === 'zh';

  const handleLoaded = useCallback(() => {
    setLoadedUrl(figureUrl);
  }, [figureUrl]);

  const handleUnavailable = useCallback(() => {
    setFailedUrl(figureUrl);
  }, [figureUrl]);

  const figLayoutId = `pub-fig-${featuredRank !== undefined ? `feat-${featuredRank}-` : ''}${pubKey}`;

  const openFigure = useCallback(() => {
    onOpenLightbox({
      layoutId: figLayoutId,
      src: figureUrl,
      alt: pub.title,
      title: pub.title,
      journal: pub.journal,
      year: pub.year,
    });
  }, [onOpenLightbox, figLayoutId, figureUrl, pub.title, pub.journal, pub.year]);

  return (
    <article
      className="group relative rounded-2xl border-b border-[var(--app-rule)]/70 px-3 py-6 transition-[background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--app-surface-card)] md:px-5"
    >
      {/* 當前閱讀行左側柔圓書籤線 */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-4 left-0 top-4 hidden w-[3px] origin-top scale-y-0 rounded-full bg-[var(--app-accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-y-100 motion-reduce:transition-none md:block"
      />
      <div className="flex flex-col gap-5 md:flex-row md:items-start md:gap-7">
        {/* 左欄：年份膠囊、預刊與通訊星號 */}
        <div className="flex flex-wrap items-center gap-2 md:w-32 md:shrink-0 md:flex-col md:items-start md:gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--app-hover)] px-3 py-0.5 font-mono text-sm font-semibold text-[var(--app-ink)] [font-variant-numeric:tabular-nums]">
              {pub.year > 0 ? pub.year : '—'}
            </span>
            {isInPress ? (
              <span className="rounded-full bg-[var(--app-accent)]/15 px-2.5 py-0.5 text-xs font-medium text-[var(--app-accent)]">
                {pubsText.inPress}
              </span>
            ) : null}
          </div>

          {featuredRank !== undefined ? (
            <span className="rounded-full bg-[#C88A2B]/15 px-2.5 py-0.5 text-xs font-semibold text-[#8A560B] dark:text-[#F3DF87]">
              {pubsText.featuredSpotlight} {String(featuredRank).padStart(2, '0')}
            </span>
          ) : null}

          {pub.is_star === '是' ? (
            <span className="text-sm font-medium text-[var(--app-accent)]">
              ★ {pubsText.corresponding}
            </span>
          ) : (
            <span className="text-sm text-[var(--app-muted)]">{pubsText.coauthor}</span>
          )}
        </div>

        {/* 中欄：書目主內容（長英文論文標題改用俐落無襯線半粗 Plus Jakarta Sans，久讀不累） */}
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="mb-2 font-sans text-lg font-semibold leading-[1.42] text-[var(--app-ink)] transition-colors group-hover:text-[var(--app-accent)] md:text-[1.18rem]">
            {pub.title}
          </h3>

          {pub.authors?.trim() ? (
            <p className="mb-2.5 text-base leading-relaxed text-[var(--app-muted)]">
              {splitAuthorsHighlighted(pub.authors)}
            </p>
          ) : null}

          {takeawayLines.length > 0 ? (
            <ul className="mb-3 space-y-1.5 rounded-xl border border-[var(--app-rule)] bg-[var(--app-bg)]/70 px-4 py-2.5 text-base leading-relaxed text-[var(--app-body)]">
              {takeawayLines.map((line, li) => (
                <li key={li}>{line}</li>
              ))}
            </ul>
          ) : null}

          <div className="mt-1 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-base">
            <span className="font-journal-italic text-base text-[var(--app-body)]">
              {pub.journal}
            </span>
            <span className="rounded-full bg-[var(--app-hover)] px-3 py-0.5 font-mono text-xs font-medium text-[var(--app-ink)] [font-variant-numeric:tabular-nums]">
              {pub.citations.toLocaleString(locale)} {pubsText.citations}
            </span>
            {pub.doi ? (
              <a
                href={pub.doi}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 break-all font-mono text-sm text-[var(--app-muted)] underline decoration-[var(--app-rule)] underline-offset-4 transition-colors hover:text-[var(--app-accent)] hover:decoration-[var(--app-accent)]"
              >
                {getLinkDisplay(pub.doi, pubsText)}
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
              </a>
            ) : null}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--app-muted)]">
            <button
              type="button"
              onClick={() => onCopyCitation(pubKey, pub, 'apa')}
              className="inline-flex min-h-[40px] items-center overflow-hidden py-1.5 transition-colors hover:text-[var(--app-ink)] sm:min-h-[32px]"
            >
              <AnimatePresence mode="wait" initial={false}>
                {isApaCopied ? (
                  <motion.span
                    key="apa-copied"
                    initial={litePub ? { opacity: 1 } : { y: 8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={litePub ? { opacity: 0 } : { y: -8, opacity: 0 }}
                    transition={{ duration: litePub ? 0 : 0.2, ease: EDITORIAL_EASE }}
                    className="inline-flex items-center gap-1 font-medium text-[var(--app-accent)]"
                  >
                    <Check className="h-4 w-4 text-[var(--app-accent)]" aria-hidden />
                    <span>{isZh ? '已複製書目' : pubsText.copiedCitation}</span>
                  </motion.span>
                ) : (
                  <motion.span
                    key="apa-copy"
                    initial={litePub ? { opacity: 1 } : { y: 8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={litePub ? { opacity: 0 } : { y: -8, opacity: 0 }}
                    transition={{ duration: litePub ? 0 : 0.2, ease: EDITORIAL_EASE }}
                    className="inline-flex items-center gap-1.5"
                  >
                    <Copy className="h-4 w-4" aria-hidden />
                    <span>{pubsText.copyCitation}</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </button>

            <button
              type="button"
              onClick={() => onCopyCitation(pubKey, pub, 'bibtex')}
              className="inline-flex min-h-[40px] items-center overflow-hidden py-1.5 font-mono transition-colors hover:text-[var(--app-ink)] sm:min-h-[32px]"
            >
              <AnimatePresence mode="wait" initial={false}>
                {isBibCopied ? (
                  <motion.span
                    key="bib-copied"
                    initial={litePub ? { opacity: 1 } : { y: 8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={litePub ? { opacity: 0 } : { y: -8, opacity: 0 }}
                    transition={{ duration: litePub ? 0 : 0.2, ease: EDITORIAL_EASE }}
                    className="inline-flex items-center gap-1 font-sans font-medium text-[var(--app-accent)]"
                  >
                    <Check className="h-4 w-4 text-[var(--app-accent)]" aria-hidden />
                    <span>{isZh ? '已複製 BibTeX' : 'BibTeX copied'}</span>
                  </motion.span>
                ) : (
                  <motion.span
                    key="bib-copy"
                    initial={litePub ? { opacity: 1 } : { y: 8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={litePub ? { opacity: 0 } : { y: -8, opacity: 0 }}
                    transition={{ duration: litePub ? 0 : 0.2, ease: EDITORIAL_EASE }}
                    className="inline-flex items-center gap-1.5"
                  >
                    <Code2 className="h-4 w-4" aria-hidden />
                    <span>BibTeX</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </button>

            {altmetricHref ? (
              <a
                href={altmetricHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1 py-1.5 transition-colors hover:text-[var(--app-accent)] hover:underline sm:min-h-[32px]"
              >
                Altmetric
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            ) : null}

            {hasAbstractBody ? (
              <button
                type="button"
                onClick={() => onToggleAbstract(pubKey)}
                aria-expanded={expanded}
                className="inline-flex min-h-[40px] items-center gap-1 py-1.5 font-medium text-[var(--app-ink)] transition-colors hover:text-[var(--app-accent)] sm:min-h-[32px]"
              >
                {expanded ? pubsText.collapseAbstract : pubsText.readAbstract}
                {expanded ? (
                  <ChevronUp className="h-4 w-4" aria-hidden />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden />
                )}
              </button>
            ) : null}
          </div>

          <AnimatePresence initial={false}>
            {expanded && hasAbstractBody ? (
              <motion.div
                key="abstract"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: litePub ? 0 : 0.18, ease: EDITORIAL_EASE }}
                className="overflow-hidden"
              >
                <p className="mt-4 rounded-xl bg-[var(--app-bg)]/80 p-4 text-base leading-relaxed text-[var(--app-body)]">
                  {pub.abstract_excerpt}
                </p>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* 右欄：溫潤圓角單篇摘要圖縮圖（載入完成確認有效寬高後才顯現相紙外框，失敗立即收合零空白方框） */}
        {showFigure ? (
          <div className="w-full shrink-0 md:w-[230px] lg:w-[252px]">
            <motion.div
              layoutId={litePub ? undefined : figLayoutId}
              transition={{ duration: 0.36, ease: EDITORIAL_EASE }}
              onClick={isFigureLoaded ? openFigure : undefined}
              className={`group/img relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl p-2.5 transition-all duration-300 ${
                isFigureLoaded
                  ? 'cursor-zoom-in border border-[var(--app-rule)] bg-[var(--app-figure-mat)] shadow-xs hover:border-[var(--app-ink)] hover:shadow-md'
                  : 'border border-transparent bg-transparent'
              }`}
            >
              <PublicationLazyImage
                key={figureUrl}
                src={figureUrl}
                alt={pub.title}
                eager={eagerMain}
                onLoaded={handleLoaded}
                onUnavailable={handleUnavailable}
                className={`editorial-figure-img h-full w-full object-contain transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isFigureLoaded ? 'opacity-100 group-hover/img:scale-[1.03]' : 'opacity-0'
                }`}
              />
              {isFigureLoaded ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openFigure();
                  }}
                  aria-label={pubsText.zoomFigure}
                  title={pubsText.zoomFigure}
                  className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--app-rule)] bg-[var(--app-bg)]/95 text-[var(--app-ink)] opacity-85 transition-colors hover:border-[var(--app-ink)] hover:bg-[var(--app-ink)] hover:text-[var(--app-bg)] focus-visible:opacity-100 group-hover/img:opacity-100 md:h-7 md:w-7 md:opacity-70"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden />
                </button>
              ) : null}
            </motion.div>
          </div>
        ) : null}
      </div>
    </article>
  );
}, (prev, next) => {
  const prevMatch = prev.copiedState?.key === prev.pubKey ? prev.copiedState.format : null;
  const nextMatch = next.copiedState?.key === next.pubKey ? next.copiedState.format : null;
  return (
    prev.pubKey === next.pubKey &&
    prev.pub.title === next.pub.title &&
    prev.pub.journal === next.pub.journal &&
    prev.pub.year === next.pub.year &&
    prev.pub.doi === next.pub.doi &&
    prev.pub.citations === next.pub.citations &&
    prev.pub.is_star === next.pub.is_star &&
    prev.pub.cover_url === next.pub.cover_url &&
    prev.pub.file_img === next.pub.file_img &&
    prev.pub.authors === next.pub.authors &&
    prev.pub.takeaway === next.pub.takeaway &&
    prev.pub.abstract_excerpt === next.pub.abstract_excerpt &&
    prev.pub.altmetric_id === next.pub.altmetric_id &&
    prev.pubsText === next.pubsText &&
    prev.lang === next.lang &&
    prev.featuredRank === next.featuredRank &&
    prev.index === next.index &&
    prev.isMobile === next.isMobile &&
    prev.litePub === next.litePub &&
    prev.locale === next.locale &&
    prev.currentYear === next.currentYear &&
    prev.onToggleAbstract === next.onToggleAbstract &&
    prev.onCopyCitation === next.onCopyCitation &&
    prev.onOpenLightbox === next.onOpenLightbox &&
    (prev.expandedKey === prev.pubKey) === (next.expandedKey === next.pubKey) &&
    prevMatch === nextMatch
  );
});

const PublicationCompactRow = memo(function PublicationCompactRow({
  pub,
  pubKey,
  pubsText,
  lang,
  locale,
  currentYear,
  copiedState,
  onCopyCitation,
}: {
  pub: Publication;
  pubKey: string;
  pubsText: PublicationsText;
  lang: Lang;
  locale: string;
  currentYear: number;
  copiedState: CopiedState;
  onCopyCitation: (key: string, pub: Publication, format: CitationFormat) => void;
}) {
  const isApaCopied = copiedState?.key === pubKey && copiedState.format === 'apa';
  const isBibCopied = copiedState?.key === pubKey && copiedState.format === 'bibtex';
  const isInPress = pub.year > currentYear;

  return (
    <article className="group relative flex flex-col gap-2 rounded-xl border-b border-[var(--app-rule)]/70 px-3 py-4 transition-[background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--app-surface-card)] md:flex-row md:items-baseline md:gap-6 md:px-4">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-0 top-3 hidden w-[3px] origin-top scale-y-0 rounded-full bg-[var(--app-accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-y-100 motion-reduce:transition-none md:block"
      />
      <div className="flex items-center gap-2 md:w-32 md:shrink-0">
        <span className="rounded-full bg-[var(--app-hover)] px-2.5 py-0.5 font-mono text-sm font-medium text-[var(--app-ink)] [font-variant-numeric:tabular-nums]">
          {pub.year > 0 ? pub.year : '—'}
        </span>
        {isInPress ? (
          <span className="rounded-full bg-[var(--app-accent)]/15 px-2 py-0.5 text-xs text-[var(--app-accent)]">
            {pubsText.inPress}
          </span>
        ) : null}
        {pub.is_star === '是' ? (
          <span
            role="img"
            className="text-sm text-[var(--app-accent)]"
            aria-label={pubsText.corresponding}
            title={pubsText.corresponding}
          >
            ★
          </span>
        ) : null}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="font-sans text-base font-semibold leading-snug text-[var(--app-ink)] transition-colors group-hover:text-[var(--app-accent)] md:text-lg">
          {pub.title}
        </h3>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-sm text-[var(--app-muted)]">
          <span className="font-journal-italic text-base text-[var(--app-body)]">{pub.journal}</span>
          <span className="font-mono text-[var(--app-ink)]">
            {pub.citations.toLocaleString(locale)} {pubsText.citations}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 text-sm">
        <button
          type="button"
          onClick={() => onCopyCitation(pubKey, pub, 'apa')}
          className={`inline-flex min-h-[40px] items-center py-1.5 transition-colors sm:min-h-[32px] ${
            isApaCopied
              ? 'font-medium text-[var(--app-accent)]'
              : 'text-[var(--app-muted)] hover:text-[var(--app-ink)]'
          }`}
        >
          {isApaCopied ? (lang === 'zh' ? '✓ 已複製' : `✓ ${pubsText.copiedCitation}`) : pubsText.copyCitation}
        </button>
        <button
          type="button"
          onClick={() => onCopyCitation(pubKey, pub, 'bibtex')}
          className={`inline-flex min-h-[40px] items-center py-1.5 font-mono transition-colors sm:min-h-[32px] ${
            isBibCopied
              ? 'font-medium text-[var(--app-accent)]'
              : 'text-[var(--app-muted)] hover:text-[var(--app-ink)]'
          }`}
        >
          {isBibCopied ? '✓ BibTeX' : 'BibTeX'}
        </button>
        {pub.doi ? (
          <a
            href={pub.doi}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1 py-1.5 font-medium text-[var(--app-ink)] underline decoration-[var(--app-rule)] underline-offset-4 transition-colors hover:text-[var(--app-accent)] hover:decoration-[var(--app-accent)] sm:min-h-[32px]"
          >
            DOI
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        ) : null}
      </div>
    </article>
  );
});

function PublicationsListSkeleton({
  prefersReducedMotion,
  pubsText,
}: {
  prefersReducedMotion: boolean | null;
  pubsText: PublicationsText;
}) {
  const pulse = prefersReducedMotion ? '' : 'animate-pulse';
  return (
    <div
      className="space-y-4 py-4"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={pubsText.loadingPublications}
    >
      {[0, 1, 2].map((i) => (
        <div key={i} className={`flex flex-col gap-3 rounded-2xl bg-[var(--app-surface-card)] p-5 ${pulse}`}>
          <div className="h-3.5 w-24 rounded-full bg-[var(--app-hover)]" />
          <div className="h-5 w-[78%] rounded-lg bg-[var(--app-hover)]" />
          <div className="h-4 w-[48%] rounded-lg bg-[var(--app-hover)]/70" />
        </div>
      ))}
    </div>
  );
}

function PublicationsSectionComponent({
  pubsText,
  lang,
  serverYear = 2026,
  allPublications,
  pubFilter,
  pubSort,
  correspondingOnly,
  activeDomainId,
  selectedJournal,
  viewMode,
  searchQuery,
  uniqueYears,
  isLoading,
  isRetrying = false,
  isUsingFallback,
  featuredPublications,
  visiblePublications,
  filteredCount,
  listRowCount,
  listAllInFeatured,
  isMobile,
  prefersReducedMotion,
  filterJumpSeq,
  onFilterChange,
  onSortChange,
  onCorrespondingToggle,
  onClearDomainFilter,
  onSelectJournal,
  onSelectTimelineYear,
  onResetAllFilters,
  onJumpToList,
  onJumpToCharts,
  onViewModeChange,
  onSearchChange,
  onLoadMore,
  onShowAllCompact,
  onRetryPublications,
}: PublicationsSectionProps) {
  useRenderProfiler('PublicationsSection');
  const litePub = Boolean(prefersReducedMotion) || isMobile;
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<CopiedState>(null);
  const [copyErrorMsg, setCopyErrorMsg] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<LightboxState>(null);
  const [isJumpHighlighted, setIsJumpHighlighted] = useState(false);
  const [showCharts, setShowCharts] = useState(true);

  // 手機／平板端預設收合雙分析圖表，讓訪客一滑到著作區就直接看到搜尋與論文列表
  useEffect(() => {
    if (window.innerWidth < 1024) {
      setShowCharts(false);
    }
  }, []);
  const locale = lang === 'zh' ? 'zh-TW' : 'en-US';
  const currentYear = serverYear;
  const activeDomain = getResearchDomainById(activeDomainId);
  const isZh = lang === 'zh';

  // 透過圖表／領域／關鍵字／⌘K 跳轉至此時，短暫亮起溫潤外框提示焦點已落於篩選結果
  useEffect(() => {
    if (filterJumpSeq <= 0) return;
    setIsJumpHighlighted(true);
    const timer = window.setTimeout(() => setIsJumpHighlighted(false), 1800);
    return () => window.clearTimeout(timer);
  }, [filterJumpSeq]);

  const handleChartYearSelect = useCallback(
    (yearOrAll: string) => {
      onSelectTimelineYear(yearOrAll);
      if (yearOrAll !== 'All') {
        onJumpToList();
      }
    },
    [onSelectTimelineYear, onJumpToList],
  );

  const handleChartJournalSelect = useCallback(
    (journal: string | null) => {
      onSelectJournal(journal);
      if (journal !== null) {
        onJumpToList();
      }
    },
    [onSelectJournal, onJumpToList],
  );

  const trimmedSearch = searchQuery.trim();
  const hasAnyActiveFilter = Boolean(
    activeDomain ||
      selectedJournal ||
      pubFilter !== 'All' ||
      correspondingOnly ||
      trimmedSearch !== '',
  );

  const onToggleAbstract = useCallback((key: string) => {
    setExpandedKey((prev) => (prev === key ? null : key));
  }, []);

  const onCopyCitation = useCallback(
    (key: string, pub: Publication, format: CitationFormat) => {
      const citation = format === 'bibtex' ? formatBibTeXString(pub) : formatCitationString(pub);
      void copyTextToClipboard(citation).then((ok) => {
        if (ok) {
          setCopyErrorMsg(null);
          setCopiedState({ key, format });
        } else {
          setCopyErrorMsg(
            isZh
              ? '無法自動複製，請手動選取文字或確認瀏覽器剪貼簿權限。'
              : 'Copy failed. Please copy manually or check clipboard permissions.',
          );
        }
      });
    },
    [isZh],
  );

  useEffect(() => {
    if (!copyErrorMsg) return;
    const timer = window.setTimeout(() => setCopyErrorMsg(null), 2600);
    return () => window.clearTimeout(timer);
  }, [copyErrorMsg]);

  useEffect(() => {
    if (!copiedState) return;
    const timer = window.setTimeout(() => setCopiedState(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedState]);

  const onOpenLightbox = useCallback((payload: NonNullable<LightboxState>) => {
    setLightbox(payload);
  }, []);

  const onCloseLightbox = useCallback(() => {
    setLightbox(null);
  }, []);

  const showFeaturedStrip = !isLoading && filteredCount > 0 && featuredPublications.length > 0;

  return (
    <section
      id="publications"
      className="scroll-mt-16 bg-[var(--app-bg-alt)] py-20 md:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="pb-4">
          <h2 className={uiTokens.sectionTitle}>
            {lang === 'en'
              ? `${pubsText.title} ${pubsText.subtitle}`
              : `${pubsText.title}${pubsText.subtitle}`}
          </h2>
        </div>
        <InkRule thick />

        {/* BAND 03 上層：可收合雙互動產出圖表分析室（左 7 欄歷年軌跡 ＋ 右 5 欄 Top 10 核心期刊） */}
        {!isLoading && allPublications.length > 0 ? (
          <div className="my-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--app-muted)]">
                {isZh
                  ? '發表趨勢與期刊分析 · 歷年軌跡與 Top 10 期刊'
                  : 'Output & Journal Analytics · Trajectory & Top 10 Journals'}
              </span>
              <button
                type="button"
                aria-expanded={showCharts}
                aria-controls="publications-analytics-deck"
                onClick={() => setShowCharts((prev) => !prev)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--app-rule)] bg-[var(--app-surface-card)] px-3.5 py-1 text-xs font-medium text-[var(--app-ink)] transition-colors hover:border-[var(--app-ink)] hover:bg-[var(--app-hover)]"
              >
                <span>
                  {showCharts
                    ? isZh
                      ? '收合圖表'
                      : 'Hide charts'
                    : isZh
                      ? '展開圖表'
                      : 'Show charts'}
                </span>
                {showCharts ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                )}
              </button>
            </div>

            {showCharts ? (
              <div
                id="publications-analytics-deck"
                className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12"
              >
                <div className="lg:col-span-7">
                  <PublicationTimelineChart
                    publications={allPublications}
                    selectedFilter={pubFilter}
                    lang={lang}
                    serverYear={currentYear}
                    onSelectYear={handleChartYearSelect}
                  />
                </div>
                <div className="lg:col-span-5">
                  <TopJournalsChart
                    publications={allPublications}
                    selectedJournal={selectedJournal}
                    lang={lang}
                    onSelectJournal={handleChartJournalSelect}
                  />
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* 篩選跳轉精準錨點：所有領域／關鍵字／年份長條／期刊長條／⌘K 點選皆直接捲動至此並高亮 */}
        <div
          id="publications-list"
          className={`atlas-card mb-6 scroll-mt-24 p-4 transition-all duration-500 sm:p-5 ${
            isJumpHighlighted
              ? 'ring-2 ring-[var(--app-accent)] shadow-[0_14px_36px_-18px_var(--app-accent)]'
              : ''
          }`}
        >
          <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2">
                <label htmlFor="pub-filter-select" className="text-sm text-[var(--app-muted)]">
                  {pubsText.filterBy}
                </label>
                <div className="relative">
                  <select
                    id="pub-filter-select"
                    value={pubFilter}
                    onChange={(e) => onFilterChange(e.target.value)}
                    className={uiTokens.fieldSelect}
                  >
                    <option value="All">{pubsText.filterAll}</option>
                    <option value="Selected">{pubsText.filterSelected}</option>
                    <optgroup label={pubsText.filterYearGroup}>
                      {uniqueYears.map((year) => {
                        const isFuture = Number(year) > currentYear;
                        return (
                          <option key={year} value={year}>
                            {isFuture ? `${year} (${pubsText.inPress})` : year}
                          </option>
                        );
                      })}
                    </optgroup>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-muted)]"
                    aria-hidden
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="pub-sort-select" className="text-sm text-[var(--app-muted)]">
                  {pubsText.sortLabel}
                </label>
                <div className="relative">
                  <select
                    id="pub-sort-select"
                    value={pubSort}
                    onChange={(e) => onSortChange(e.target.value as PubSort)}
                    className={uiTokens.fieldSelect}
                  >
                    <option value="newest">{pubsText.sortNewest}</option>
                    <option value="citations">{pubsText.sortCitations}</option>
                    <option value="starred">{pubsText.sortStarred}</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-muted)]"
                    aria-hidden
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={onCorrespondingToggle}
                aria-pressed={correspondingOnly}
                className={`rounded-full border px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                  correspondingOnly
                    ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-[var(--app-bg)]'
                    : 'border-[var(--app-rule)] bg-[var(--app-bg)] text-[var(--app-muted)] hover:border-[var(--app-ink)] hover:text-[var(--app-ink)]'
                }`}
              >
                ★ {pubsText.correspondingOnly}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative basis-full sm:basis-auto sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-muted)]"
                  aria-hidden
                />
                <input
                  id="pub-search-input"
                  name="q"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={pubsText.searchPlaceholder}
                  aria-label={pubsText.searchAriaLabel}
                  className="w-full rounded-full border border-[var(--app-rule)] bg-[var(--app-bg)] py-2 pl-9 pr-9 text-sm text-[var(--app-ink)] placeholder:text-[var(--app-muted)] focus:border-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--app-surface-card)]"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label={pubsText.clearSearch}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[var(--app-muted)] hover:text-[var(--app-ink)]"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                ) : null}
              </div>

              <div
                role="group"
                aria-label={isZh ? '檢視模式切換' : 'View mode'}
                className="inline-flex shrink-0 rounded-full border border-[var(--app-rule)] bg-[var(--app-bg)] p-0.5 text-sm"
              >
                <button
                  type="button"
                  onClick={() => onViewModeChange('card')}
                  aria-pressed={viewMode === 'card'}
                  className={`rounded-full px-3.5 py-1.5 whitespace-nowrap transition-colors ${
                    viewMode === 'card'
                      ? 'bg-[var(--app-ink)] font-semibold text-[var(--app-bg)]'
                      : 'text-[var(--app-muted)] hover:text-[var(--app-ink)]'
                  }`}
                >
                  {pubsText.viewCard}
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange('compact')}
                  aria-pressed={viewMode === 'compact'}
                  className={`rounded-full px-3.5 py-1.5 whitespace-nowrap transition-colors ${
                    viewMode === 'compact'
                      ? 'bg-[var(--app-ink)] font-semibold text-[var(--app-bg)]'
                      : 'text-[var(--app-muted)] hover:text-[var(--app-ink)]'
                  }`}
                >
                  {pubsText.viewCompact}
                </button>
              </div>

              {!isLoading ? (
                <span
                  className="ml-auto shrink-0 rounded-full bg-[var(--app-hover)] px-3.5 py-1.5 font-mono text-sm text-[var(--app-muted)] [font-variant-numeric:tabular-nums] sm:ml-0"
                  aria-live="polite"
                >
                  {pubsText.resultCount.replace('{count}', String(filteredCount))}
                </span>
              ) : null}
            </div>
          </div>

          {/* 完整即時篩選狀態橫幅（顯示所有套用條件、符合篇數、回到圖表與一鍵清除） */}
          {hasAnyActiveFilter ? (
            <div
              role="region"
              aria-label={isZh ? '目前套用之篩選條件' : 'Active publication filters'}
              className="mt-4 flex flex-col gap-3 rounded-2xl border border-[var(--app-accent)]/35 bg-[var(--app-accent)]/[0.07] px-4 py-3 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--app-accent)]">
                  <Filter className="h-4 w-4 shrink-0" aria-hidden />
                  <span>
                    {isZh ? '目前篩選' : 'Filtered'}
                  </span>
                  <span className="rounded-full bg-[var(--app-accent)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--app-bg)] [font-variant-numeric:tabular-nums]">
                    {isZh
                      ? `${filteredCount} 篇`
                      : `${filteredCount} ${filteredCount === 1 ? 'paper' : 'papers'}`}
                  </span>
                </span>

                {activeDomain ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[var(--app-accent)]/40 bg-[var(--app-surface-card)] px-3.5 py-1 text-[var(--app-ink)] shadow-2xs">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: activeDomain.color }}
                    />
                    <span>
                      {isZh ? '研究領域：' : 'Area: '}
                      <strong>{isZh ? activeDomain.labelZh : activeDomain.labelEn}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={onClearDomainFilter}
                      aria-label={isZh ? '清除領域篩選' : 'Clear area filter'}
                      className="relative -mr-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--app-muted)] after:absolute after:-inset-1.5 hover:bg-[var(--app-ink)] hover:text-[var(--app-bg)] sm:after:hidden"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </span>
                ) : null}

                {selectedJournal ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[var(--app-accent)]/40 bg-[var(--app-surface-card)] px-3.5 py-1 text-[var(--app-ink)] shadow-2xs">
                    <span>
                      {isZh ? '期刊：' : 'Journal: '}
                      <strong className="font-journal-italic">{selectedJournal}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectJournal(null)}
                      aria-label={isZh ? '清除期刊篩選' : 'Clear journal filter'}
                      className="relative -mr-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--app-muted)] after:absolute after:-inset-1.5 hover:bg-[var(--app-ink)] hover:text-[var(--app-bg)] sm:after:hidden"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </span>
                ) : null}

                {pubFilter !== 'All' ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[var(--app-accent)]/40 bg-[var(--app-surface-card)] px-3.5 py-1 text-[var(--app-ink)] shadow-2xs">
                    <span>
                      {pubFilter === 'Selected' ? (
                        <strong>{pubsText.filterSelected}</strong>
                      ) : (
                        <>
                          {isZh ? '年份：' : 'Year: '}
                          <strong className="font-mono">
                            {isZh
                              ? `${pubFilter} 年${Number(pubFilter) > currentYear ? '（預刊）' : ''}`
                              : `${pubFilter}${Number(pubFilter) > currentYear ? ' (In Press)' : ''}`}
                          </strong>
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => onFilterChange('All')}
                      aria-label={isZh ? '清除年份篩選' : 'Clear year filter'}
                      className="relative -mr-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--app-muted)] after:absolute after:-inset-1.5 hover:bg-[var(--app-ink)] hover:text-[var(--app-bg)] sm:after:hidden"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </span>
                ) : null}

                {correspondingOnly ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[var(--app-accent)]/40 bg-[var(--app-surface-card)] px-3.5 py-1 text-[var(--app-ink)] shadow-2xs">
                    <strong>★ {pubsText.correspondingOnly}</strong>
                    <button
                      type="button"
                      onClick={onCorrespondingToggle}
                      aria-label={isZh ? '取消僅看通訊作者' : 'Clear corresponding filter'}
                      className="relative -mr-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--app-muted)] after:absolute after:-inset-1.5 hover:bg-[var(--app-ink)] hover:text-[var(--app-bg)] sm:after:hidden"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </span>
                ) : null}

                {trimmedSearch ? (
                  <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--app-accent)]/40 bg-[var(--app-surface-card)] px-3.5 py-1 text-[var(--app-ink)] shadow-2xs">
                    <span className="truncate max-w-[260px] sm:max-w-[360px]">
                      {isZh ? '關鍵字：' : 'Query: '}
                      <strong>「{trimmedSearch}」</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label={pubsText.clearSearch}
                      className="relative -mr-1.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--app-muted)] after:absolute after:-inset-1.5 hover:bg-[var(--app-ink)] hover:text-[var(--app-bg)] sm:after:hidden"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </span>
                ) : null}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onJumpToCharts}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--app-rule)] bg-[var(--app-surface-card)] px-3 py-1 text-xs font-medium text-[var(--app-muted)] transition-colors hover:border-[var(--app-ink)] hover:text-[var(--app-ink)]"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                  {isZh ? '回到統計圖表' : 'Back to charts'}
                </button>
                <button
                  type="button"
                  onClick={onResetAllFilters}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--app-ink)] px-3.5 py-1 text-xs font-semibold text-[var(--app-bg)] transition-colors hover:bg-[var(--app-accent)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                  {isZh ? '清除全部篩選' : 'Reset all'}
                </button>
              </div>
            </div>
          ) : null}

          {copyErrorMsg ? (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-[#9E3B33]/35 bg-[#9E3B33]/[0.06] px-4 py-2 text-sm text-[#9E3B33]"
            >
              {copyErrorMsg}
            </p>
          ) : null}

          {isUsingFallback ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-accent)]/35 bg-[var(--app-bg)] px-4 py-2.5 text-sm text-[var(--app-accent)]">
              <span>{pubsText.offlineFallbackNote}</span>
              {onRetryPublications ? (
                <button
                  type="button"
                  disabled={isRetrying}
                  onClick={onRetryPublications}
                  className="inline-flex min-h-[36px] items-center rounded-full border border-[var(--app-accent)]/40 bg-[var(--app-surface-card)] px-3.5 py-1 text-xs font-semibold text-[var(--app-accent)] transition-colors hover:bg-[var(--app-accent)] hover:text-[var(--app-bg)] disabled:opacity-60"
                >
                  {isRetrying
                    ? isZh
                      ? '同步中…'
                      : 'Syncing…'
                    : isZh
                      ? '重新同步'
                      : 'Retry'}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* 著作目錄列表 */}
        {isLoading ? (
          <PublicationsListSkeleton prefersReducedMotion={prefersReducedMotion} pubsText={pubsText} />
        ) : filteredCount === 0 ? (
          <div
            className="atlas-card flex flex-col items-center gap-4 px-6 py-16 text-center text-base text-[var(--app-muted)]"
            role="status"
            aria-live="polite"
          >
            <p>{pubsText.emptyPublications}</p>
            {hasAnyActiveFilter ? (
              <button
                type="button"
                onClick={onResetAllFilters}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-ink)] px-5 py-2 text-sm font-semibold text-[var(--app-bg)] transition-colors hover:bg-[var(--app-accent)]"
              >
                <X className="h-4 w-4" aria-hidden />
                {isZh ? '清除全部篩選，顯示完整著作' : 'Reset all filters'}
              </button>
            ) : null}
          </div>
        ) : (
          <LayoutGroup id="publications-figures">
            <div className="group/list space-y-1">
              {showFeaturedStrip ? (
                <>
                  <div className="border-b border-[var(--app-rule)]/70 px-3 pb-2 pt-1 text-xs font-semibold tracking-wide text-[#8A560B] dark:text-[#F3DF87] md:px-5">
                    {isZh
                      ? '代表著作精選 · Representative Highlights'
                      : 'Representative Highlights'}
                  </div>
                  {featuredPublications.map((pub, fi) => {
                    const key = getPublicationKey(pub, fi);
                    return (
                      <PublicationJournalRow
                        key={key}
                        pubKey={key}
                        pub={pub}
                        pubsText={pubsText}
                        lang={lang}
                        isMobile={isMobile}
                        litePub={litePub}
                        featuredRank={fi + 1}
                        index={fi}
                        locale={locale}
                        currentYear={currentYear}
                        expandedKey={expandedKey}
                        copiedState={copiedState}
                        onToggleAbstract={onToggleAbstract}
                        onCopyCitation={onCopyCitation}
                        onOpenLightbox={onOpenLightbox}
                      />
                    );
                  })}
                  {visiblePublications.length > 0 ? (
                    <div className="border-b border-[var(--app-rule)]/70 px-3 pb-2 pt-7 text-xs font-semibold tracking-wide text-[var(--app-muted)] md:px-5">
                      {isZh
                        ? '完整編年目錄 · Complete Chronological List'
                        : 'Complete Chronological List'}
                    </div>
                  ) : null}
                </>
              ) : null}

              {listAllInFeatured ? (
                <p className="py-6 text-center text-base text-[var(--app-muted)]">
                  {pubsText.allInFeaturedNote}
                </p>
              ) : null}

              {visiblePublications.length > 0
                ? viewMode === 'compact'
                  ? (
                      <>
                        <div className="flex items-center gap-2 border-b border-[var(--app-rule)]/70 px-3 pb-2 pt-1 text-xs text-[var(--app-muted)] md:px-4">
                          <span className="font-medium text-[var(--app-accent)]" aria-hidden="true">
                            ★
                          </span>
                          <span>
                            {isZh
                              ? '代表通訊作者'
                              : 'Indicates Corresponding Author'}
                          </span>
                        </div>
                        {visiblePublications.map((pub, i) => {
                          const key = getPublicationKey(pub, i);
                          return (
                            <PublicationCompactRow
                              key={key}
                              pubKey={key}
                              pub={pub}
                              pubsText={pubsText}
                              lang={lang}
                              locale={locale}
                              currentYear={currentYear}
                              copiedState={copiedState}
                              onCopyCitation={onCopyCitation}
                            />
                          );
                        })}
                      </>
                    )
                  : visiblePublications.map((pub, i) => {
                      const key = getPublicationKey(pub, i);
                      return (
                        <PublicationJournalRow
                          key={key}
                          pubKey={key}
                          pub={pub}
                          pubsText={pubsText}
                          lang={lang}
                          isMobile={isMobile}
                          litePub={litePub}
                          index={i + featuredPublications.length}
                          locale={locale}
                          currentYear={currentYear}
                          expandedKey={expandedKey}
                          copiedState={copiedState}
                          onToggleAbstract={onToggleAbstract}
                          onCopyCitation={onCopyCitation}
                          onOpenLightbox={onOpenLightbox}
                        />
                      );
                    })
                : null}
            </div>
          </LayoutGroup>
        )}

        <FigureLightboxModal
          lightbox={lightbox}
          closeLabel={pubsText.closeLightbox}
          onClose={onCloseLightbox}
        />

        {!isLoading && filteredCount > 0 && visiblePublications.length < listRowCount && (
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onLoadMore}
              className={`${uiTokens.buttonOutline} inline-flex min-h-[44px] items-center gap-2 px-8 py-3 text-base`}
            >
              {isZh
                ? `${pubsText.loadMore}（已顯示 ${featuredPublications.length + visiblePublications.length} / ${filteredCount} 篇）`
                : `${pubsText.loadMore} (${featuredPublications.length + visiblePublications.length} of ${filteredCount} shown)`}
              <ChevronDown className="h-4 w-4" aria-hidden />
            </button>
            {onShowAllCompact ? (
              <button
                type="button"
                onClick={onShowAllCompact}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--app-rule)] bg-[var(--app-bg)] px-6 py-3 text-sm font-medium text-[var(--app-accent)] transition-colors hover:border-[var(--app-accent)] hover:bg-[var(--app-hover)]"
              >
                {isZh
                  ? `精簡檢視全部 ${filteredCount} 篇`
                  : `View all ${filteredCount} compact`}
              </button>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}

export const PublicationsSection = memo(PublicationsSectionComponent);
