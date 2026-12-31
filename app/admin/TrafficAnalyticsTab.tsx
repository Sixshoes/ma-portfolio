'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ExternalLink,
  Globe2,
  Loader2,
  Monitor,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Tablet,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  aggregateDailyTraffic,
  type DailyTrafficDoc,
  type DeviceBucket,
} from '@/lib/analytics';
import { loadAnalyticsDailyFromFirestore } from '@/lib/firebase';

type TrafficAnalyticsTabProps = {
  onToast: (type: 'ok' | 'err', text: string) => void;
};

type RangeOption = 7 | 30 | 90;

const VERCEL_ANALYTICS_URL = 'https://vercel.com/sixshoes-projects/ma-portfolio/analytics';

const DEVICE_META: Record<
  DeviceBucket,
  { icon: React.ComponentType<{ className?: string }>; color: string }
> = {
  desktop: { icon: Monitor, color: 'var(--admin-accent)' },
  mobile: { icon: Smartphone, color: 'var(--admin-emerald-bar)' },
  tablet: { icon: Tablet, color: '#C88A2B' },
};

/**
 * 後台「流量監測」分頁：
 * 整合 Vercel Web Analytics 捷徑與站內 Firestore 第一方隱私友善統計（國家、來源、裝置、每日趨勢）。
 */
export function TrafficAnalyticsTab({ onToast }: TrafficAnalyticsTabProps) {
  const [rangeDays, setRangeDays] = useState<RangeOption>(30);
  const [docs, setDocs] = useState<DailyTrafficDoc[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'loaded' | 'rules_pending' | 'error'>(
    'loading',
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const fetchTraffic = useCallback(async () => {
    setLoadState('loading');
    setErrorMessage(null);
    try {
      const loaded = await loadAnalyticsDailyFromFirestore(180);
      setDocs(loaded);
      setLastSyncedAt(new Date().toLocaleTimeString('zh-TW', { hour12: false }));
      setLoadState('loaded');
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const msg = err instanceof Error ? err.message : String(err);
      if (code === 'permission-denied' || /permission/i.test(msg)) {
        setLoadState('rules_pending');
        setErrorMessage('Firestore 尚未發布最新版 analyticsDaily 安全規則，因此後台暫時無法讀取流量彙總資料。');
      } else {
        setLoadState('error');
        setErrorMessage(msg);
      }
    }
  }, []);

  useEffect(() => {
    void fetchTraffic();
  }, [fetchTraffic]);

  const handleSendTestVisit = useCallback(async () => {
    setIsSendingTest(true);
    try {
      const res = await fetch('/api/analytics/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referrer: '', isNewVisitor: true }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        reason?: string;
        skipped?: string;
      };

      if (res.status === 200 && body.ok) {
        onToast('ok', '已成功寫入一筆測試造訪紀錄，並同步更新下方報表。');
        await fetchTraffic();
      } else if (body.reason === 'rules_pending') {
        onToast('err', 'Firestore 規則尚未更新：請先於 Firebase Console 發布最新版 firestore.rules。');
        setLoadState('rules_pending');
      } else if (body.skipped === 'unconfigured') {
        onToast('err', '尚未設定 Firebase 環境變數，無法寫入第一方流量紀錄。');
      } else {
        onToast('err', `測試寫入尚未完成（狀態碼 ${res.status}）。`);
      }
    } catch (err) {
      onToast('err', `送出測試造訪失敗：${err instanceof Error ? err.message : '網路錯誤'}`);
    } finally {
      setIsSendingTest(false);
    }
  }, [fetchTraffic, onToast]);

  const summary = useMemo(
    () => aggregateDailyTraffic(docs, rangeDays),
    [docs, rangeDays],
  );

  const maxDailyPv = useMemo(
    () => Math.max(1, ...summary.dailySeries.map((pt) => pt.pageviews)),
    [summary.dailySeries],
  );

  const hoveredPoint =
    hoveredIdx !== null ? summary.dailySeries[hoveredIdx] ?? null : null;

  const deviceTotal = summary.devices.reduce((acc, d) => acc + d.count, 0);

  return (
    <div className="space-y-6">
      {/* 控制列：時間區間、重新整理、測試造訪與 Vercel 官方儀表板 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="選擇流量統計時間區間"
            className="inline-flex rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-subtle)] p-0.5"
          >
            {([7, 30, 90] as const).map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={rangeDays === days}
                onClick={() => {
                  setHoveredIdx(null);
                  setRangeDays(days);
                }}
                className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  rangeDays === days
                    ? 'bg-[var(--admin-accent)] text-[var(--admin-accent-fg)]'
                    : 'text-[var(--admin-muted)] hover:text-[var(--admin-ink)]'
                }`}
              >
                近 {days} 天
              </button>
            ))}
          </div>

          {lastSyncedAt ? (
            <span className="font-mono text-xs text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
              最後更新 {lastSyncedAt}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSendingTest}
            onClick={() => void handleSendTestVisit()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--admin-brass-border)] bg-[var(--admin-brass-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--admin-brass)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSendingTest ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Activity className="h-3.5 w-3.5" />
            )}
            送出測試造訪
          </button>

          <button
            type="button"
            disabled={loadState === 'loading'}
            onClick={() => void fetchTraffic()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--admin-rule)] bg-[var(--admin-surface)] px-3.5 py-2 text-xs font-medium text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadState === 'loading' ? 'animate-spin' : ''}`} />
            重新整理
          </button>

          <a
            href={VERCEL_ANALYTICS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--admin-ink)] px-3.5 py-2 text-xs font-semibold text-[var(--admin-canvas)] transition-opacity hover:opacity-90"
          >
            Vercel 官方分析
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* 狀態：Firestore 安全規則尚未發布導引 */}
      {loadState === 'rules_pending' ? (
        <div className="rounded-xl border border-[var(--admin-brass-border)] bg-[var(--admin-brass-bg)] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl space-y-2">
              <h2 className="font-editorial flex items-center gap-2 text-lg font-semibold text-[var(--admin-ink)]">
                <ShieldAlert className="h-5 w-5 shrink-0 text-[var(--admin-brass)]" />
                尚須發布最新版 firestore.rules 以啟用站內報表
              </h2>
              <p className="text-sm leading-relaxed text-[var(--admin-body)]">
                {errorMessage}
              </p>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--admin-body)]">
                <li>開啟 Firebase Console 進入 Firestore Database 的 Rules 分頁。</li>
                <li>貼入本專案根目錄更新後的 firestore.rules 並按「發布」。</li>
                <li>確認 isAdmin 清單內包含目前登入的管理者信箱。</li>
              </ol>
              <p className="text-xs text-[var(--admin-muted)]">
                同時 Vercel Web Analytics 與 Speed Insights 已部署完成，無須等待規則發布即可在 Vercel 官方分析後台累積資料。
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchTraffic()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--admin-brass-border)] bg-[var(--admin-surface-raised)] px-4 py-2 text-xs font-semibold text-[var(--admin-ink)] transition-colors hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              重新檢查
            </button>
          </div>
        </div>
      ) : null}

      {loadState === 'error' ? (
        <div className="rounded-xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-bg)] p-5 text-sm text-[var(--admin-danger)]">
          讀取流量資料失敗：{errorMessage}
        </div>
      ) : null}

      {/* 統一細線四欄流量指標帶 */}
      <div className="grid grid-cols-2 divide-y divide-[var(--admin-rule)] overflow-hidden rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="px-5 py-4">
          <div className="text-xs text-[var(--admin-muted)]">
            近 {rangeDays} 天總瀏覽人次
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold text-[var(--admin-ink)] [font-variant-numeric:tabular-nums] sm:text-[1.75rem]">
              {loadState === 'loading' ? '—' : summary.totalPageviews.toLocaleString('en-US')}
            </span>
            {loadState === 'loaded' && summary.deltaPct !== null ? (
              <span
                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold [font-variant-numeric:tabular-nums] ${
                  summary.deltaPct >= 0
                    ? 'bg-[var(--admin-ok-bg)] text-[var(--admin-ok)]'
                    : 'bg-[var(--admin-danger-bg)] text-[var(--admin-danger)]'
                }`}
              >
                {summary.deltaPct >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {summary.deltaPct >= 0 ? `+${summary.deltaPct}%` : `${summary.deltaPct}%`}
              </span>
            ) : null}
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs text-[var(--admin-muted)]">
            近 {rangeDays} 天獨立訪客
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[var(--admin-accent)] [font-variant-numeric:tabular-nums] sm:text-[1.75rem]">
            {loadState === 'loading' ? '—' : summary.totalVisitors.toLocaleString('en-US')}
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs text-[var(--admin-muted)]">今日造訪人次</div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[var(--admin-ink)] [font-variant-numeric:tabular-nums] sm:text-[1.75rem]">
              {loadState === 'loading' ? '—' : summary.todayPageviews.toLocaleString('en-US')}
            </span>
            {loadState === 'loaded' ? (
              <span className="font-mono text-xs text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
                訪客 {summary.todayVisitors}
              </span>
            ) : null}
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs text-[var(--admin-muted)]">主要來源國與海外佔比</div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
            <span className="font-editorial truncate text-xl font-semibold text-[var(--admin-ink)] sm:text-2xl">
              {loadState === 'loading'
                ? '—'
                : summary.topCountry
                  ? summary.topCountry.label
                  : '尚無資料'}
            </span>
            {loadState === 'loaded' && summary.totalPageviews > 0 ? (
              <span className="shrink-0 font-mono text-xs text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
                海外 {summary.internationalPct}%
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* 每日瀏覽與獨立訪客趨勢長條圖 */}
      <div className="rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[var(--admin-ink)]">
              每日造訪趨勢
            </h2>
            <p className="mt-0.5 text-xs text-[var(--admin-muted)]">
              {hoveredPoint
                ? `${hoveredPoint.date} · 瀏覽人次 ${hoveredPoint.pageviews} · 獨立訪客 ${hoveredPoint.visitors}`
                : '滑過或聚焦長條可查看當日瀏覽人次與獨立訪客，以台灣時區計算'}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[var(--admin-body)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: 'color-mix(in srgb, var(--admin-accent) 34%, transparent)' }}
              />
              瀏覽人次
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--admin-accent)]" />
              獨立訪客
            </span>
          </div>
        </div>

        {loadState === 'loaded' && summary.totalPageviews === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--admin-rule)] bg-[var(--admin-surface)] px-4 text-center">
            <Globe2 className="h-6 w-6 text-[var(--admin-muted)]" />
            <p className="text-sm font-medium text-[var(--admin-ink)]">
              目前尚未收到第一方造訪紀錄
            </p>
            <p className="text-xs text-[var(--admin-muted)]">
              正式站上線後會自動統計真實訪客，也可以按右上角「送出測試造訪」確認管線運作正常。
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div className="relative" style={{ minWidth: rangeDays === 90 ? '680px' : '100%' }}>
              {/* 水平基準格線與最大值刻度 */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-4 h-48 flex flex-col justify-between"
              >
                {[100, 75, 50, 25].map((pct) => (
                  <div
                    key={pct}
                    className="relative border-t border-dashed border-[var(--admin-rule)]/80"
                  >
                    {pct === 100 ? (
                      <span className="absolute -top-4 left-0 font-mono text-[10px] text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
                        {maxDailyPv}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>

              <div
                className="relative z-10 flex h-52 items-end gap-[3px] border-b border-[var(--admin-rule)] pt-4"
                role="img"
                aria-label={`近 ${rangeDays} 天每日瀏覽人次與獨立訪客長條圖`}
              >
                {summary.dailySeries.map((pt, idx) => {
                  const pvHeightPct =
                    pt.pageviews > 0 ? Math.max(4, Math.round((pt.pageviews / maxDailyPv) * 100)) : 0;
                  const uvHeightPct =
                    pt.visitors > 0 ? Math.max(4, Math.round((pt.visitors / maxDailyPv) * 100)) : 0;
                  const isHovered = hoveredIdx === idx;
                  return (
                    <button
                      key={pt.date}
                      type="button"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onFocus={() => setHoveredIdx(idx)}
                      onBlur={() => setHoveredIdx(null)}
                      aria-label={`${pt.date}：瀏覽 ${pt.pageviews} 次，獨立訪客 ${pt.visitors} 人`}
                      className={`group relative flex h-full flex-1 cursor-pointer items-end justify-center rounded-t-sm transition-colors focus-visible:outline-2 focus-visible:outline-[var(--admin-accent)] ${
                        isHovered ? 'bg-[var(--admin-accent-soft)]' : 'hover:bg-[var(--admin-accent-soft)]'
                      }`}
                    >
                      {pvHeightPct > 0 ? (
                        <span
                          className="relative flex w-[78%] max-w-[34px] items-end justify-center rounded-t-sm transition-colors"
                          style={{
                            height: `${pvHeightPct}%`,
                            backgroundColor: 'color-mix(in srgb, var(--admin-accent) 34%, transparent)',
                          }}
                        >
                          {uvHeightPct > 0 ? (
                            <span
                              className="w-full rounded-t-sm bg-[var(--admin-accent)]"
                              style={{
                                height: `${Math.min(100, Math.round((pt.visitors / Math.max(1, pt.pageviews)) * 100))}%`,
                              }}
                            />
                          ) : null}
                        </span>
                      ) : (
                        <span className="h-[2px] w-[78%] max-w-[34px] rounded-full bg-[var(--admin-rule)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
              <span>{summary.dailySeries[0]?.shortLabel ?? ''}</span>
              <span>
                {summary.dailySeries[Math.floor(summary.dailySeries.length / 2)]?.shortLabel ?? ''}
              </span>
              <span>{summary.dailySeries[summary.dailySeries.length - 1]?.shortLabel ?? ''}</span>
            </div>
          </div>
        )}
      </div>

      {/* 三欄細分報表：國家與地區、來源網域、裝置類型 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* 國家與地區 */}
        <section className="rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] p-5">
          <h3 className="font-editorial mb-4 text-base font-semibold text-[var(--admin-ink)]">
            國家與地區分佈
          </h3>
          {summary.countries.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--admin-muted)]">尚無國家來源紀錄</p>
          ) : (
            <div className="space-y-3.5">
              {summary.countries.map((item) => (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--admin-ink)]">
                      <span className="shrink-0 rounded-md bg-[var(--admin-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--admin-muted)]">
                        {item.code === 'UNKNOWN' ? 'LOC' : item.code}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
                      {item.count} · {item.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--admin-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--admin-accent)]"
                      style={{ width: `${Math.max(3, Math.min(100, item.pct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 來源網域 */}
        <section className="rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] p-5">
          <h3 className="font-editorial mb-4 text-base font-semibold text-[var(--admin-ink)]">
            來源網域分佈
          </h3>
          {summary.referrers.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--admin-muted)]">尚無來源網域紀錄</p>
          ) : (
            <div className="space-y-3.5">
              {summary.referrers.map((item) => (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span
                      className="truncate font-medium text-[var(--admin-ink)]"
                      title={item.label}
                    >
                      {item.label}
                    </span>
                    <span className="shrink-0 font-mono text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
                      {item.count} · {item.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--admin-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--admin-emerald-bar)]"
                      style={{ width: `${Math.max(3, Math.min(100, item.pct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 裝置類型 */}
        <section className="rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface-raised)] p-5">
          <h3 className="font-editorial mb-4 text-base font-semibold text-[var(--admin-ink)]">
            裝置類型分佈
          </h3>
          {deviceTotal === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--admin-muted)]">尚無裝置分佈紀錄</p>
          ) : (
            <div className="space-y-4">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--admin-subtle)]">
                {summary.devices.map((d) =>
                  d.count > 0 ? (
                    <div
                      key={d.key}
                      style={{
                        width: `${d.pct}%`,
                        backgroundColor: DEVICE_META[d.key].color,
                      }}
                      title={`${d.label} ${d.pct}%`}
                    />
                  ) : null,
                )}
              </div>

              <div className="divide-y divide-[var(--admin-rule)]">
                {summary.devices.map((d) => {
                  const Icon = DEVICE_META[d.key].icon;
                  return (
                    <div
                      key={d.key}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <span className="flex items-center gap-2.5 font-medium text-[var(--admin-ink)]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: DEVICE_META[d.key].color }}
                        />
                        <Icon className="h-4 w-4 text-[var(--admin-muted)]" />
                        {d.label}
                      </span>
                      <span className="font-mono text-xs text-[var(--admin-muted)] [font-variant-numeric:tabular-nums]">
                        <strong className="text-[var(--admin-ink)]">{d.count}</strong> · {d.pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 隱私說明 */}
      <p className="rounded-xl border border-[var(--admin-rule)] bg-[var(--admin-surface)] px-4 py-3 text-xs leading-relaxed text-[var(--admin-muted)]">
        隱私說明：本報表與 Vercel Web Analytics 均不寫入 Cookie、不追蹤個人身分、也不保存訪客 IP 位址，且已自動過濾搜尋引擎爬蟲與後台管理路徑。國家欄位由 Vercel 邊緣節點自動提供，本機測試會顯示為未識別或本機。
      </p>
    </div>
  );
}
