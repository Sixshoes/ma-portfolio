'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CloudDownload,
  Download,
  ExternalLink,
  ImageOff,
  Images,
  Loader2,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useTheme } from '@/app/ThemeContext';
import { ElectrochromicToggle } from '@/app/components/ElectrochromicToggle';
import {
  computeHIndex,
  getPublicationKey,
  normalizePublicationsFromJson,
  type Publication,
} from '@/lib/publications';
import { LEGACY_PORTAL_PAPERS_URL } from '@/lib/papersCache';
import {
  getFirebaseServices,
  isFirebaseConfigured,
  loadPublicationsBundleFromFirestore,
  savePublicationsBundleToFirestore,
  type PublicationsBundleDoc,
} from '@/lib/firebase';
import { PublicationEditorModal } from './PublicationEditorModal';
import { ChalkboardManagerTab } from './ChalkboardManagerTab';
import { TrafficAnalyticsTab } from './TrafficAnalyticsTab';

type AdminFilter = 'all' | 'starred' | 'highCited' | 'missingCover';
type AdminSort = 'newest' | 'citations' | 'title';
type AdminSectionTab = 'publications' | 'chalkboards' | 'analytics';
type DataLoadState = 'idle' | 'loading' | 'loaded' | 'error';

const PAGE_SIZE = 25;

const SECTION_META: Record<AdminSectionTab, { heading: string; subtitle: string }> = {
  publications: {
    heading: '論文著作目錄',
    subtitle: '管理期刊著作、單篇圖解摘要與即時引用統計',
  },
  chalkboards: {
    heading: '親筆黑板手稿',
    subtitle: '維護講堂推導照片、公式註解與首頁輪播排序',
  },
  analytics: {
    heading: '全站流量監測',
    subtitle: '檢視每日造訪趨勢、訪客國家來源與閱讀裝置分佈',
  },
};

function ArchivalSeal({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <polygon
        points="12,2.5 20.2,7.25 20.2,16.75 12,21.5 3.8,16.75 3.8,7.25"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <polygon
        points="12,6.5 16.8,9.25 16.8,14.75 12,17.5 7.2,14.75 7.2,9.25"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.65"
      />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
    </svg>
  );
}

function createClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pub-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function AdminDashboard() {
  const configured = isFirebaseConfigured();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!configured);
  const [adminStatus, setAdminStatus] = useState<'idle' | 'checking' | 'allowed' | 'denied'>('idle');
  const [adminDenyReason, setAdminDenyReason] = useState<string | null>(null);
  const [bundle, setBundle] = useState<PublicationsBundleDoc | null>(null);
  const [loadState, setLoadState] = useState<DataLoadState>('idle');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AdminFilter>('all');
  const [sort, setSort] = useState<AdminSort>('newest');
  const [page, setPage] = useState(1);
  const [sectionTab, setSectionTab] = useState<AdminSectionTab>('publications');
  const [chalkboardsDirty, setChalkboardsDirty] = useState(false);

  const [editorTarget, setEditorTarget] = useState<{ open: boolean; pub: Publication | null }>({
    open: false,
    pub: null,
  });

  const fileImportRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // 監聽 Firebase Auth 登入狀態
  useEffect(() => {
    if (!configured) return;
    const { auth } = getFirebaseServices();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, [configured]);

  // 透過伺服器端 GET /api/admin/verify 驗證 Firebase ID Token 與 ADMIN_EMAILS 白名單
  const verifyServerAdmin = useCallback(async (currentUser: User, signal?: AbortSignal) => {
    setAdminStatus('checking');
    setAdminDenyReason(null);
    try {
      const token = await currentUser.getIdToken();
      if (signal?.aborted) return;
      const res = await fetch('/api/admin/verify', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
        signal,
      });
      if (signal?.aborted) return;
      const body = (await res.json().catch(() => ({}))) as {
        isAdmin?: boolean;
        error?: string;
      };
      if (res.ok && body.isAdmin === true) {
        setAdminStatus('allowed');
      } else {
        setAdminStatus('denied');
        setAdminDenyReason(body.error ?? `驗證失敗（HTTP ${res.status}）`);
      }
    } catch (err) {
      if (signal?.aborted) return;
      setAdminStatus('denied');
      setAdminDenyReason(err instanceof Error ? err.message : '無法連線至權限驗證端點');
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setAdminStatus('idle');
      setAdminDenyReason(null);
      return;
    }
    const controller = new AbortController();
    void verifyServerAdmin(user, controller.signal);
    return () => controller.abort();
  }, [user, verifyServerAdmin]);

  const fetchFirestoreData = useCallback(async () => {
    setLoadState('loading');
    setLoadError(null);
    try {
      const doc = await loadPublicationsBundleFromFirestore();
      setBundle(doc);
      setLoadState('loaded');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未知錯誤';
      setLoadError(msg);
      setLoadState('error');
      showToast('err', `讀取 Firestore 失敗：${msg}`);
    }
  }, [showToast]);

  useEffect(() => {
    if (user && adminStatus === 'allowed') {
      void fetchFirestoreData();
    }
  }, [user, adminStatus, fetchFirestoreData]);

  const triggerRevalidate = useCallback(async (currentUser: User) => {
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch('/api/revalidate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        return { ok: false, error: body.error ?? `HTTP ${res.status}` };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : '網路錯誤' };
    }
  }, []);

  const persistAndPublish = useCallback(
    async (nextItems: Publication[], successLabel: string) => {
      if (!user?.email) throw new Error('尚未登入管理者帳號');
      setBusyAction('saving');
      try {
        const saved = await savePublicationsBundleToFirestore(nextItems, user.email);
        setBundle(saved);
        const rev = await triggerRevalidate(user);
        if (rev.ok) {
          showToast('ok', `${successLabel}，已同步刷新正式官網快取。`);
        } else {
          showToast(
            'err',
            `${successLabel}（Firestore 已存檔，但即時刷新快取失敗：${rev.error}，官網將於 ISR 週期自動更新）`,
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '寫入失敗';
        if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
          throw new Error(
            '權限不足（permission-denied）：請確認已在 Firebase Console 部署 firestore.rules 且包含您的管理員信箱。',
          );
        }
        throw err;
      } finally {
        setBusyAction(null);
      }
    },
    [user, triggerRevalidate, showToast],
  );

  const handleSignIn = async () => {
    setBusyAction('auth');
    try {
      const { auth, googleProvider } = getFirebaseServices();
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      showToast('err', `Google 登入失敗：${err instanceof Error ? err.message : '已取消'}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSignOut = async () => {
    setBusyAction('auth');
    try {
      const { auth } = getFirebaseServices();
      await signOut(auth);
      setBundle(null);
      setLoadState('idle');
      setLoadError(null);
      setAdminStatus('idle');
      setAdminDenyReason(null);
      setEditorTarget({ open: false, pub: null });
      setSectionTab('publications');
      setChalkboardsDirty(false);
      setSearch('');
      setFilter('all');
      setPage(1);
    } catch (err) {
      showToast('err', `登出失敗：${err instanceof Error ? err.message : '未知錯誤'}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSwitchSectionTab = (nextTab: AdminSectionTab) => {
    if (nextTab === sectionTab) return;
    if (
      sectionTab === 'chalkboards' &&
      chalkboardsDirty &&
      !window.confirm('黑板手稿相簿尚有未儲存的變更，確定要切換分頁並放棄未儲存內容嗎？')
    ) {
      return;
    }
    if (sectionTab === 'chalkboards') {
      setChalkboardsDirty(false);
    }
    setSectionTab(nextTab);
  };

  const handleImportFromPortal = async () => {
    if (loadState !== 'loaded') {
      showToast('err', '尚未完成 Firestore 資料讀取，請先重新載入後再進行匯入。');
      return;
    }
    if (
      bundle &&
      bundle.items.length > 0 &&
      !window.confirm(
        `Firestore 目前已有 ${bundle.items.length} 筆資料。確定要從 B 站 papers.json 重新匯入並覆蓋嗎？（建議先按「匯出備份 JSON」）`,
      )
    ) {
      return;
    }

    setBusyAction('importing');
    try {
      const res = await fetch(LEGACY_PORTAL_PAPERS_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw: unknown = await res.json();
      const parsed = normalizePublicationsFromJson(raw).map((p) => ({
        ...p,
        id: p.id?.trim() || createClientUuid(),
      }));
      if (parsed.length === 0) throw new Error('B 站資料為空');

      await persistAndPublish(parsed, `已成功匯入 ${parsed.length} 篇論文`);
    } catch (err) {
      showToast('err', `匯入失敗：${err instanceof Error ? err.message : '未知錯誤'}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportLocalJson = async (file: File | undefined) => {
    if (!file) return;
    if (loadState !== 'loaded') {
      showToast('err', '尚未完成 Firestore 資料讀取，請先重新載入後再進行匯入。');
      return;
    }
    setBusyAction('importing');
    try {
      const text = await file.text();
      const raw = JSON.parse(text) as unknown;
      const list = Array.isArray(raw)
        ? raw
        : raw && typeof raw === 'object' && Array.isArray((raw as { items?: unknown }).items)
          ? (raw as { items: unknown[] }).items
          : null;
      if (!list) throw new Error('JSON 格式錯誤，需為論文陣列或含 items 陣列的備份檔。');

      const parsed = normalizePublicationsFromJson(list).map((p) => ({
        ...p,
        id: p.id?.trim() || createClientUuid(),
      }));
      if (parsed.length === 0) throw new Error('檔案中找不到有效論文資料。');

      if (
        bundle &&
        bundle.items.length > 0 &&
        !window.confirm(`即將匯入 ${parsed.length} 篇論文並覆蓋現有 ${bundle.items.length} 篇，確定嗎？`)
      ) {
        return;
      }

      await persistAndPublish(parsed, `已匯入 ${parsed.length} 篇論文`);
    } catch (err) {
      showToast('err', `匯入 JSON 失敗：${err instanceof Error ? err.message : '格式錯誤'}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportJson = () => {
    const items = bundle?.items ?? [];
    const blob = new Blob([JSON.stringify(items, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ma-publications-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSaveOne = async (savedPub: Publication) => {
    if (loadState !== 'loaded') {
      throw new Error('尚未完成 Firestore 資料讀取，為避免覆蓋現有論文清單已取消寫入，請先重試讀取。');
    }
    const current = bundle?.items ?? [];
    const original = editorTarget.pub;
    const existsIndex = original
      ? current.findIndex(
          (item) =>
            item === original ||
            (Boolean(original.id) && item.id === original.id) ||
            getPublicationKey(item) === getPublicationKey(original),
        )
      : current.findIndex(
          (item) =>
            (Boolean(savedPub.id) && item.id === savedPub.id) ||
            getPublicationKey(item) === getPublicationKey(savedPub),
        );

    const nextItems =
      existsIndex >= 0
        ? current.map((item, idx) => (idx === existsIndex ? savedPub : item))
        : [savedPub, ...current];

    await persistAndPublish(nextItems, existsIndex >= 0 ? '已更新論文資料' : '已新增論文');
    setEditorTarget({ open: false, pub: null });
  };

  const handleDeleteOne = async (pub: Publication) => {
    if (loadState !== 'loaded') {
      showToast('err', '尚未完成 Firestore 資料讀取，無法執行刪除。');
      return;
    }
    if (!window.confirm(`確定要刪除論文？\n\n「${pub.title}」`)) return;
    const current = bundle?.items ?? [];
    const targetKey = getPublicationKey(pub);
    const targetIdx = current.findIndex(
      (item) =>
        item === pub ||
        (Boolean(pub.id) && item.id === pub.id) ||
        getPublicationKey(item) === targetKey,
    );
    if (targetIdx < 0) return;
    const nextItems = current.filter((_, idx) => idx !== targetIdx);
    try {
      await persistAndPublish(nextItems, '已刪除該篇論文');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '刪除失敗');
    }
  };

  const handleManualRevalidate = async () => {
    if (!user) return;
    setBusyAction('revalidating');
    const rev = await triggerRevalidate(user);
    setBusyAction(null);
    if (rev.ok) {
      showToast('ok', '正式官網快取已即時刷新！');
    } else {
      showToast('err', `刷新失敗：${rev.error}`);
    }
  };

  const handleSyncMetadata = async () => {
    if (!user || !bundle || bundle.items.length === 0) return;
    setBusyAction('syncing');
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/sync-metadata', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: bundle.items,
          citationPolicy: 'crossref-floor',
          fillAuthors: true,
          fixKnownAnomalies: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        items?: Publication[];
        report?: {
          totalBefore: number;
          totalAfter: number;
          dedupedCount: number;
          doiRecoveredCount: number;
          titlesFixedCount: number;
          authorsFilledCount: number;
          citationsUpdatedCount: number;
          localTotalCitations: number;
          updatedTotalCitations: number;
          localHIndex: number;
          updatedHIndex: number;
        };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.items || !data.report) {
        showToast('err', `比對更新失敗：${data.error ?? `HTTP ${res.status}`}`);
        return;
      }

      const r = data.report;
      const totalChanges =
        r.dedupedCount +
        r.doiRecoveredCount +
        r.titlesFixedCount +
        r.authorsFilledCount +
        r.citationsUpdatedCount;
      if (totalChanges === 0) {
        showToast('ok', '已完成 Crossref / OpenAlex 比對，目前所有引用數與作者名單皆已是最新！');
        return;
      }

      const confirmMsg = [
        '已完成 Crossref（最保守引用下限）與 OpenAlex 全量比對：',
        `• 引用數更新：${r.citationsUpdatedCount} 篇（總引用 ${r.localTotalCitations} → ${r.updatedTotalCitations}，H-index ${r.localHIndex} → ${r.updatedHIndex}）`,
        `• 自動補齊作者名單：${r.authorsFilledCount} 篇`,
        `• 合併重複 / 補回 DOI / 修缺字標題：${r.dedupedCount} / ${r.doiRecoveredCount} / ${r.titlesFixedCount} 筆`,
        '',
        '確定寫入 Firestore 並立即刷新正式官網嗎？',
      ].join('\n');

      if (!window.confirm(confirmMsg)) {
        return;
      }

      await persistAndPublish(
        data.items,
        `已同步更新 ${r.citationsUpdatedCount} 篇引用與 ${r.authorsFilledCount} 篇作者名單`,
      );
    } catch (err) {
      showToast('err', `比對更新失敗：${err instanceof Error ? err.message : '網路錯誤'}`);
    } finally {
      setBusyAction(null);
    }
  };

  const getIdToken = useCallback(async () => {
    if (!user) throw new Error('尚未登入管理者帳號');
    return user.getIdToken();
  }, [user]);

  const items = useMemo(() => bundle?.items ?? [], [bundle]);
  const missingCoverCount = useMemo(
    () => items.filter((p) => !p.cover_url?.trim()).length,
    [items],
  );
  const totalCitations = useMemo(() => items.reduce((s, p) => s + p.citations, 0), [items]);
  const hIndex = useMemo(() => computeHIndex(items), [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = items;
    if (filter === 'starred') list = list.filter((p) => p.is_star === '是');
    else if (filter === 'highCited') list = list.filter((p) => p.citations >= 50);
    else if (filter === 'missingCover') list = list.filter((p) => !p.cover_url?.trim());

    if (q) {
      list = list.filter((p) =>
        `${p.title} ${p.journal} ${p.year} ${p.doi} ${p.authors ?? ''}`.toLowerCase().includes(q),
      );
    }

    return [...list].sort((a, b) => {
      if (sort === 'citations') return b.citations - a.citations || b.year - a.year;
      if (sort === 'title') return a.title.localeCompare(b.title);
      return b.year - a.year || b.citations - a.citations;
    });
  }, [items, filter, search, sort]);

  const handleThemeToggle = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      toggleTheme({
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      });
    },
    [toggleTheme],
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageItems = filteredItems.slice(pageStart, pageStart + PAGE_SIZE);
  const rangeStart = filteredItems.length === 0 ? 0 : pageStart + 1;
  const rangeEnd = Math.min(filteredItems.length, pageStart + pageItems.length);
  const currentMeta = SECTION_META[sectionTab];

  // 狀態 1：尚未設定 Firebase 環境變數
  if (!configured) {
    return (
      <div className="relative mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 pb-12 pt-20 sm:py-16">
        <div className="fixed right-4 top-4 z-20 sm:right-5 sm:top-5">
          <ElectrochromicToggle isDark={isDark} lang="zh" onToggle={handleThemeToggle} />
        </div>
        <div className="w-full rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] p-8 shadow-[0_18px_50px_-24px_rgba(16,27,34,0.22)]">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--admin-brass-border)] bg-[var(--admin-brass-bg)] text-[var(--admin-brass)]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="font-editorial mb-3 text-2xl font-semibold text-[var(--admin-ink)]">
            Firebase 尚未設定環境變數
          </h1>
          <p className="mb-5 text-sm leading-relaxed text-[var(--admin-body)]">
            目前官網仍正常使用備援資料運作。請依專案根目錄的{' '}
            <code className="rounded bg-[var(--admin-subtle)] px-1.5 py-0.5 text-[var(--admin-accent)]">
              FIREBASE_SETUP.md
            </code>{' '}
            步驟，於{' '}
            <code className="rounded bg-[var(--admin-subtle)] px-1.5 py-0.5 text-[var(--admin-accent)]">
              .env.local
            </code>{' '}
            與 Vercel 填入下列環境變數後重新整理：
          </p>
          <ul className="mb-6 space-y-1.5 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-subtle)] p-4 font-mono text-xs text-[var(--admin-body)]">
            <li>NEXT_PUBLIC_FIREBASE_API_KEY</li>
            <li>NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN</li>
            <li>NEXT_PUBLIC_FIREBASE_PROJECT_ID</li>
            <li>NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET</li>
            <li>NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID</li>
            <li>NEXT_PUBLIC_FIREBASE_APP_ID</li>
            <li>ADMIN_EMAILS</li>
            <li>ELSEVIER_API_KEY</li>
          </ul>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface)] px-4 py-2 text-sm font-medium text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)]"
          >
            返回正式官網
            <ExternalLink className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  // 載入 Auth 狀態中
  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6">
        <ArchivalSeal className="h-9 w-9 text-[var(--admin-accent)] opacity-80" />
        <div className="flex items-center gap-2.5 text-sm text-[var(--admin-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--admin-accent)]" />
          正在確認登入狀態...
        </div>
      </div>
    );
  }

  // 狀態 2：未登入（雙欄建築典藏登入冊）
  if (!user) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center px-4 pb-10 pt-20 sm:px-6 sm:py-12">
        <div className="fixed right-4 top-4 z-20 flex items-center gap-2 sm:right-5 sm:top-5">
          <ElectrochromicToggle isDark={isDark} lang="zh" onToggle={handleThemeToggle} />
        </div>

        <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] shadow-[0_22px_60px_-28px_rgba(16,27,34,0.34)] lg:grid-cols-12">
          {/* 左側：黑板講堂質感典藏封面 */}
          <div className="chalkboard-hall-bg relative flex flex-col justify-between overflow-hidden p-8 text-[#F4F1E8] sm:p-10 lg:col-span-5">
            <svg
              aria-hidden="true"
              viewBox="0 0 320 360"
              fill="none"
              className="pointer-events-none absolute -right-12 -top-8 h-[400px] w-[360px] opacity-[0.13]"
            >
              <g stroke="#F3DF87" strokeWidth="0.7">
                <polygon points="160,24 220,58 220,126 160,160 100,126 100,58" />
                <polygon points="220,126 280,160 280,228 220,262 160,228 160,160" />
                <polygon points="100,126 160,160 160,228 100,262 40,228 40,160" />
                <polygon points="160,228 220,262 220,330 160,364 100,330 100,262" />
                <line x1="160" y1="0" x2="160" y2="360" strokeDasharray="3 5" />
                <line x1="0" y1="160" x2="320" y2="160" strokeDasharray="3 5" />
              </g>
            </svg>

            <div className="relative z-10">
              <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-lg border border-[#F3DF87]/35 bg-[#13261F]/70 text-[#F3DF87]">
                <ArchivalSeal className="h-6 w-6" />
              </div>
              <div className="font-editorial text-2xl font-semibold tracking-tight text-[#FAF6EA]">
                馬遠榮副校長
              </div>
              <div className="mt-1 font-serif text-sm text-[#D7E3DC]">
                Prof. Yuan-Ron Ma
              </div>
              <div className="mt-8 h-px w-12 bg-[#F3DF87]/45" />
              <ul className="mt-6 space-y-3 text-sm text-[#E4EDE7]">
                <li className="flex items-center gap-2.5">
                  <BookOpen className="h-4 w-4 shrink-0 text-[#F3DF87]" />
                  <span>著作目錄與圖解摘要管理</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Images className="h-4 w-4 shrink-0 text-[#F3DF87]" />
                  <span>講堂親筆黑板手稿典藏</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <BarChart3 className="h-4 w-4 shrink-0 text-[#F3DF87]" />
                  <span>全站隱私友善流量監測</span>
                </li>
              </ul>
            </div>

            <div className="relative z-10 mt-10 border-t border-[#F3DF87]/20 pt-4 text-xs leading-relaxed text-[#B9CEC3]">
              Fo Guang University · National Dong Hwa University
            </div>
          </div>

          {/* 右側：管理員驗證登入區 */}
          <div className="flex flex-col justify-center p-8 sm:p-10 lg:col-span-7">
            <h1 className="font-editorial text-2xl font-semibold text-[var(--admin-ink)] sm:text-[1.75rem]">
              登入典藏管理後台
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-[var(--admin-muted)]">
              請使用已授權的管理者 Google 帳號完成驗證，即可即時編輯論文目錄、維護黑板手稿相簿與檢視全站流量報表。
            </p>

            {toast ? (
              <div className="mt-5 flex items-center gap-2 rounded-lg border border-[var(--admin-danger-border)] bg-[var(--admin-danger-bg)] px-4 py-2.5 text-xs text-[var(--admin-danger)]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{toast.text}</span>
              </div>
            ) : null}

            <div className="mt-7 space-y-4">
              <button
                type="button"
                disabled={busyAction === 'auth'}
                onClick={handleSignIn}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg bg-[var(--admin-accent)] px-5 text-sm font-semibold text-[var(--admin-accent-fg)] transition-colors hover:bg-[var(--admin-accent-hover)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {busyAction === 'auth' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                使用 Google 帳號登入
              </button>

              <div className="flex items-center justify-between border-t border-[var(--admin-rule)] pt-4 text-xs text-[var(--admin-muted)]">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--admin-accent)]"
                >
                  ← 返回正式官網
                </Link>
                <span>僅限授權管理員存取</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 狀態 3：向伺服器端驗證管理員資格中
  if (adminStatus === 'idle' || adminStatus === 'checking') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6">
        <ArchivalSeal className="h-9 w-9 text-[var(--admin-accent)] opacity-80" />
        <div className="flex items-center gap-2.5 text-sm text-[var(--admin-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--admin-accent)]" />
          正在向伺服器驗證管理員權限...
        </div>
      </div>
    );
  }

  // 狀態 4：已登入但非白名單帳號或驗證失敗
  if (adminStatus !== 'allowed') {
    return (
      <div className="relative mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 pb-10 pt-20 sm:py-0">
        <div className="fixed right-4 top-4 z-20 sm:right-5 sm:top-5">
          <ElectrochromicToggle isDark={isDark} lang="zh" onToggle={handleThemeToggle} />
        </div>
        <div className="w-full rounded-xl border border-[var(--admin-danger-border)] bg-[var(--admin-surface-raised)] p-8 text-center shadow-[0_18px_50px_-24px_rgba(16,27,34,0.22)]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--admin-danger-border)] bg-[var(--admin-danger-bg)] text-[var(--admin-danger)]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-editorial mb-2 text-2xl font-semibold text-[var(--admin-ink)]">
            無管理權限
          </h1>
          <p className="mb-4 text-sm leading-relaxed text-[var(--admin-body)]">
            目前登入帳號{' '}
            <span className="font-mono font-medium text-[var(--admin-ink)]">{user.email}</span>{' '}
            無法通過伺服器端管理員驗證。
          </p>
          {adminDenyReason ? (
            <p className="mb-6 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-subtle)] px-3 py-2 font-mono text-xs text-[var(--admin-muted)]">
              {adminDenyReason}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void verifyServerAdmin(user)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface)] px-4 py-2 text-sm font-medium text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)]"
            >
              <RefreshCw className="h-4 w-4" />
              重新驗證
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface)] px-4 py-2 text-sm font-medium text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-danger-border)] hover:text-[var(--admin-danger)]"
            >
              <LogOut className="h-4 w-4" />
              切換其他帳號
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 狀態 5：管理後台主介面（桌面左側典藏導覽欄 + 手機頂部列 + 右側工作區）
  const navItems: Array<{
    key: AdminSectionTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    hasDot?: boolean;
  }> = [
    {
      key: 'publications',
      label: '著作目錄',
      icon: BookOpen,
      badge: loadState === 'loaded' ? String(items.length) : '—',
    },
    {
      key: 'chalkboards',
      label: '黑板手稿',
      icon: Images,
      hasDot: chalkboardsDirty,
    },
    {
      key: 'analytics',
      label: '流量監測',
      icon: BarChart3,
    },
  ];

  return (
    <div className="min-h-screen lg:flex">
      {/* 桌面版左側典藏導覽欄 */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col justify-between border-r border-[var(--admin-rule)] bg-[var(--admin-rail)] px-4 py-6 lg:flex">
        <div>
          <div className="flex items-center gap-3 border-b border-[var(--admin-rule)] px-2 pb-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] text-[var(--admin-accent)]">
              <ArchivalSeal className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="font-editorial truncate text-base font-semibold leading-tight text-[var(--admin-ink)]">
                馬遠榮副校長
              </div>
              <div className="mt-0.5 truncate text-xs text-[var(--admin-muted)]">
                典藏管理工作台
              </div>
            </div>
          </div>

          <nav aria-label="後台功能導覽" className="mt-5 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = sectionTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSwitchSectionTab(item.key)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                    isActive
                      ? 'border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] font-semibold text-[var(--admin-ink)] shadow-[0_1px_2px_rgba(20,23,26,0.06)]'
                      : 'border-transparent font-medium text-[var(--admin-muted)] hover:bg-[var(--admin-surface)]/70 hover:text-[var(--admin-ink)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[var(--admin-accent)]' : 'text-[var(--admin-muted)]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined ? (
                    <span className="font-mono text-xs text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
                      {item.badge}
                    </span>
                  ) : item.hasDot ? (
                    <span
                      title="有尚未發布的變更"
                      className="h-2 w-2 rounded-full bg-[var(--admin-brass)]"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-[var(--admin-rule)] pt-4">
          <div className="space-y-1.5">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-between rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] px-3 py-2 text-xs font-medium text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)]"
            >
              <span>查看正式官網</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleManualRevalidate}
              className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface)] px-3 py-2 text-xs font-medium text-[var(--admin-body)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>刷新官網快取</span>
              <RefreshCw
                className={`h-3.5 w-3.5 ${busyAction === 'revalidating' ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          {bundle?.updatedAt ? (
            <div className="px-1 font-mono text-[11px] leading-relaxed text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
              最後發布 {new Date(bundle.updatedAt).toLocaleString('zh-TW')}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 border-t border-[var(--admin-rule)] pt-3">
            <div className="min-w-0">
              <div
                className="truncate font-mono text-[11px] text-[var(--admin-ink)]"
                title={user.email ?? undefined}
              >
                {user.email}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs text-[var(--admin-muted)] transition-colors hover:text-[var(--admin-danger)]"
              >
                <LogOut className="h-3.5 w-3.5" />
                登出帳號
              </button>
            </div>
            <ElectrochromicToggle isDark={isDark} lang="zh" onToggle={handleThemeToggle} />
          </div>
        </div>
      </aside>

      {/* 手機與平板頂部導覽列 */}
      <div className="sticky top-0 z-30 border-b border-[var(--admin-rule)] bg-[var(--admin-rail)]/95 backdrop-blur-md lg:hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] text-[var(--admin-accent)]">
              <ArchivalSeal className="h-4 w-4" />
            </div>
            <span className="font-editorial truncate text-base font-semibold text-[var(--admin-ink)]">
              馬遠榮副校長
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="查看正式官網"
              title="查看正式官網"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)]"
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleManualRevalidate}
              aria-label="刷新官網快取"
              title="刷新官網快取"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${busyAction === 'revalidating' ? 'animate-spin' : ''}`}
              />
            </button>
            <ElectrochromicToggle isDark={isDark} lang="zh" onToggle={handleThemeToggle} />
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="登出帳號"
              title="登出帳號"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] text-[var(--admin-muted)] transition-colors hover:border-[var(--admin-danger-border)] hover:text-[var(--admin-danger)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav
          aria-label="後台功能分頁"
          className="flex items-center gap-1 overflow-x-auto border-t border-[var(--admin-rule)]/70 px-4"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = sectionTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSwitchSectionTab(item.key)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm transition-colors ${
                  isActive
                    ? 'border-[var(--admin-accent)] font-semibold text-[var(--admin-ink)]'
                    : 'border-transparent font-medium text-[var(--admin-muted)] hover:text-[var(--admin-ink)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.hasDot ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--admin-brass)]" />
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* 右側主工作區 */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-6xl">
          <header className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--admin-rule)] pb-5">
            <div>
              <h1 className="font-editorial text-2xl font-semibold text-[var(--admin-ink)] sm:text-[1.75rem]">
                {currentMeta.heading}
              </h1>
              <p className="mt-1 text-sm text-[var(--admin-muted)]">{currentMeta.subtitle}</p>
            </div>
            {sectionTab === 'publications' ? (
              <button
                type="button"
                disabled={loadState !== 'loaded' || busyAction !== null}
                onClick={() => setEditorTarget({ open: true, pub: null })}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--admin-accent)] px-4 text-sm font-semibold text-[var(--admin-accent-fg)] transition-colors hover:bg-[var(--admin-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plus className="h-4 w-4" />
                新增論文
              </button>
            ) : null}
          </header>

          {toast ? (
            <div
              role="status"
              className={`mb-6 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
                toast.type === 'ok'
                  ? 'border-[var(--admin-ok-border)] bg-[var(--admin-ok-bg)] text-[var(--admin-ok)]'
                  : 'border-[var(--admin-danger-border)] bg-[var(--admin-danger-bg)] text-[var(--admin-danger)]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                {toast.type === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                )}
                <span>{toast.text}</span>
              </span>
              <button
                type="button"
                aria-label="關閉訊息"
                onClick={() => setToast(null)}
                className="cursor-pointer rounded-md p-1 opacity-75 transition-opacity hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          {sectionTab === 'chalkboards' ? (
            <ChalkboardManagerTab
              user={user}
              onTriggerRevalidate={triggerRevalidate}
              onToast={showToast}
              onDirtyChange={setChalkboardsDirty}
            />
          ) : sectionTab === 'analytics' ? (
            <TrafficAnalyticsTab onToast={showToast} />
          ) : (
            <>
              {/* 統一細線四欄典藏指標帶 */}
              <div className="mb-6 grid grid-cols-2 divide-y divide-[var(--admin-rule)] overflow-hidden rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] lg:grid-cols-4 lg:divide-x lg:divide-y-0">
                {[
                  {
                    label: '總論文數',
                    value: loadState === 'loaded' ? items.length.toLocaleString('en-US') : '—',
                    tone: 'default' as const,
                  },
                  {
                    label: '總引用次數',
                    value: loadState === 'loaded' ? totalCitations.toLocaleString('en-US') : '—',
                    tone: 'default' as const,
                  },
                  {
                    label: '即時 H-Index',
                    value: loadState === 'loaded' ? String(hIndex) : '—',
                    tone: 'accent' as const,
                  },
                  {
                    label: '無摘要圖篇數',
                    value: loadState === 'loaded' ? String(missingCoverCount) : '—',
                    tone: missingCoverCount > 0 ? ('brass' as const) : ('default' as const),
                  },
                ].map((metric) => (
                  <div key={metric.label} className="px-5 py-4">
                    <div className="text-xs text-[var(--admin-muted)]">{metric.label}</div>
                    <div
                      className={`mt-1.5 font-mono text-2xl font-semibold [font-variant-numeric:tabular-nums] sm:text-[1.75rem] ${
                        metric.tone === 'accent'
                          ? 'text-[var(--admin-accent)]'
                          : metric.tone === 'brass'
                            ? 'text-[var(--admin-brass)]'
                            : 'text-[var(--admin-ink)]'
                      }`}
                    >
                      {metric.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* 讀取失敗阻斷警示 */}
              {loadState === 'error' ? (
                <div className="mb-6 rounded-xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-bg)] p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="mb-1.5 flex items-center gap-2 text-base font-semibold text-[var(--admin-danger)]">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        Firestore 資料讀取失敗，已暫時鎖定寫入以保護既有資料
                      </h2>
                      <p className="font-mono text-xs text-[var(--admin-danger)]/90">{loadError}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void fetchFirestoreData()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--admin-danger-border)] bg-[var(--admin-surface-raised)] px-4 py-2 text-xs font-semibold text-[var(--admin-danger)] transition-colors hover:opacity-90"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      重試讀取
                    </button>
                  </div>
                </div>
              ) : null}

              {/* 首次啟用導引 */}
              {loadState === 'loaded' && items.length === 0 ? (
                <div className="mb-6 rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] p-6">
                  <h2 className="font-editorial mb-2 text-xl font-semibold text-[var(--admin-ink)]">
                    尚未建立 Firestore 論文資料
                  </h2>
                  <p className="mb-5 max-w-2xl text-sm leading-relaxed text-[var(--admin-body)]">
                    點擊下方按鈕即可自動抓取現有論文清單並寫入 Firestore 單一彙總文件，或從本機上傳清洗後的 JSON 檔案。
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={handleImportFromPortal}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--admin-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--admin-accent-fg)] transition-colors hover:bg-[var(--admin-accent-hover)] disabled:opacity-50"
                    >
                      {busyAction === 'importing' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CloudDownload className="h-4 w-4" />
                      )}
                      從研究入口匯入論文
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => fileImportRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface)] px-4 py-2.5 text-sm font-medium text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)]"
                    >
                      <Upload className="h-4 w-4" />
                      從本機上傳 JSON
                    </button>
                  </div>
                </div>
              ) : null}

              {/* 搜尋篩選與資料工具整合列 */}
              <div className="mb-5 rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)]">
                <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="relative w-full lg:max-w-md">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--admin-muted)]" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="搜尋標題、期刊、年份或 DOI..."
                      className="w-full rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-subtle)] py-2 pl-9 pr-9 text-sm text-[var(--admin-ink)] placeholder:text-[var(--admin-muted)]/80 focus:border-[var(--admin-accent)] focus:bg-[var(--admin-surface-raised)] focus:outline-none"
                    />
                    {search ? (
                      <button
                        type="button"
                        aria-label="清除搜尋"
                        onClick={() => {
                          setSearch('');
                          setPage(1);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-[var(--admin-muted)] transition-colors hover:text-[var(--admin-ink)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        ['all', '全部'],
                        ['starred', '通訊作者'],
                        ['highCited', '高引用 ≥50'],
                        ['missingCover', `無摘要圖 ${missingCoverCount}`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={filter === key}
                        onClick={() => {
                          setFilter(key);
                          setPage(1);
                        }}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          filter === key
                            ? 'border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] font-semibold text-[var(--admin-accent)]'
                            : 'border-[var(--admin-rule)] bg-transparent text-[var(--admin-muted)] hover:border-[var(--admin-accent)]/50 hover:text-[var(--admin-ink)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}

                    <div className="relative">
                      <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value as AdminSort)}
                        aria-label="排序方式"
                        className="custom-select cursor-pointer rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-subtle)] py-1.5 pl-3 pr-8 text-xs font-medium text-[var(--admin-ink)] focus:border-[var(--admin-accent)] focus:outline-none"
                      >
                        <option value="newest">最新年份優先</option>
                        <option value="citations">引用次數高到低</option>
                        <option value="title">標題 A–Z</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--admin-muted)]" />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-[var(--admin-rule)] bg-[var(--admin-surface)] px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileImportRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        void handleImportLocalJson(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      disabled={loadState !== 'loaded' || items.length === 0 || busyAction !== null}
                      onClick={() => void handleSyncMetadata()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--admin-brass-border)] bg-[var(--admin-brass-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-brass)] transition-colors hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {busyAction === 'syncing' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      同步引用與作者
                    </button>
                    <button
                      type="button"
                      disabled={loadState !== 'loaded' || busyAction !== null}
                      onClick={() => fileImportRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--admin-body)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      匯入 JSON
                    </button>
                    <button
                      type="button"
                      disabled={loadState !== 'loaded' || items.length === 0}
                      onClick={handleExportJson}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--admin-body)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      匯出備份
                    </button>
                    {loadState === 'loaded' && items.length > 0 ? (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleImportFromPortal}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs text-[var(--admin-muted)] transition-colors hover:border-[var(--admin-rule)] hover:text-[var(--admin-ink)] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <CloudDownload className="h-3.5 w-3.5" />
                        從備援重同步
                      </button>
                    ) : null}
                  </div>
                  <span className="font-mono text-xs text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
                    符合 {filteredItems.length} 篇
                  </span>
                </div>
              </div>

              {/* 論文清單與骨架載入態 */}
              {loadState === 'idle' || loadState === 'loading' ? (
                <div
                  aria-label="正在讀取論文資料"
                  className="divide-y divide-[var(--admin-rule)] overflow-hidden rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)]"
                >
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="flex animate-pulse items-center gap-4 p-4">
                      <div className="h-14 w-24 shrink-0 rounded-lg bg-[var(--admin-subtle)]" />
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex gap-2">
                          <div className="h-4 w-12 rounded bg-[var(--admin-subtle)]" />
                          <div className="h-4 w-24 rounded bg-[var(--admin-subtle)]" />
                        </div>
                        <div className="h-4 w-4/5 rounded bg-[var(--admin-subtle)]" />
                      </div>
                      <div className="hidden gap-2 sm:flex">
                        <div className="h-8 w-16 rounded-lg bg-[var(--admin-subtle)]" />
                        <div className="h-8 w-16 rounded-lg bg-[var(--admin-subtle)]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : loadState === 'error' ? null : filteredItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--admin-rule)] bg-[var(--admin-surface)] px-6 py-14 text-center">
                  <Search className="mx-auto mb-3 h-6 w-6 text-[var(--admin-muted)]" />
                  <p className="text-sm font-medium text-[var(--admin-ink)]">
                    找不到符合目前條件的論文
                  </p>
                  <p className="mt-1 text-xs text-[var(--admin-muted)]">
                    請調整關鍵字或切換篩選條件後再試一次。
                  </p>
                  {(search || filter !== 'all') ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setFilter('all');
                        setPage(1);
                      }}
                      className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)]"
                    >
                      重設篩選條件
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="divide-y divide-[var(--admin-rule)] overflow-hidden rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)]">
                  {pageItems.map((pub, idx) => {
                    const key = getPublicationKey(pub, idx);
                    const thumb = pub.cover_url?.trim() || '';
                    return (
                      <article
                        key={key}
                        className="flex flex-col gap-4 p-4 transition-colors hover:bg-[var(--admin-surface)] sm:flex-row sm:items-center"
                      >
                        <div className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--admin-rule)] bg-[var(--app-figure-mat)]">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="editorial-figure-img h-full w-full object-contain p-1"
                            />
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#6B7077]">
                              <ImageOff className="h-3.5 w-3.5" /> 純文字
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                            <span className="rounded-md bg-[var(--admin-accent-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--admin-accent)] [font-variant-numeric:tabular-nums]">
                              {pub.year || '-'}
                            </span>
                            {pub.is_star === '是' ? (
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--admin-brass)]">
                                <Star className="h-3 w-3 fill-current" />
                                通訊作者
                              </span>
                            ) : null}
                            <span className="font-mono text-[var(--admin-body)] [font-variant-numeric:tabular-nums]">
                              引用 {pub.citations}
                            </span>
                            <span className="font-journal-italic truncate text-[var(--admin-muted)]">
                              · {pub.journal}
                            </span>
                          </div>
                          <h3 className="line-clamp-2 text-sm font-medium leading-snug text-[var(--admin-ink)]">
                            {pub.title}
                          </h3>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            disabled={loadState !== 'loaded' || busyAction !== null}
                            onClick={() => setEditorTarget({ open: true, pub })}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            編輯
                          </button>
                          <button
                            type="button"
                            disabled={loadState !== 'loaded' || busyAction !== null}
                            onClick={() => handleDeleteOne(pub)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--admin-rule)] bg-transparent px-3 py-1.5 text-xs text-[var(--admin-muted)] transition-colors hover:border-[var(--admin-danger-border)] hover:bg-[var(--admin-danger-bg)] hover:text-[var(--admin-danger)] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            刪除
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* 分頁控制 */}
              {totalPages > 1 ? (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 font-mono text-xs text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
                  <span>
                    第 {rangeStart}–{rangeEnd} 篇，共 {filteredItems.length} 篇
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="cursor-pointer rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] px-3.5 py-2 text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      上一頁
                    </button>
                    <span className="px-2">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="cursor-pointer rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] px-3.5 py-2 text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      下一頁
                    </button>
                  </div>
                </div>
              ) : null}

              {/* 新增／編輯論文視窗 */}
              {editorTarget.open ? (
                <PublicationEditorModal
                  key={editorTarget.pub ? getPublicationKey(editorTarget.pub) : 'new'}
                  initial={editorTarget.pub}
                  isSaving={busyAction === 'saving'}
                  getIdToken={getIdToken}
                  onClose={() => setEditorTarget({ open: false, pub: null })}
                  onSave={handleSaveOne}
                />
              ) : null}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
