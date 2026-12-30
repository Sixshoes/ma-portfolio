'use client';

import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import type { Publication } from '@/lib/publications';
import { EDITORIAL_EASE } from '@/app/components/EditorialMotion';

type YearBucket = {
  year: number;
  count: number;
  starredCount: number;
  citations: number;
};

type PublicationTimelineChartProps = {
  publications: Publication[];
  selectedFilter: string;
  lang: 'en' | 'zh';
  serverYear?: number;
  onSelectYear: (yearOrAll: string) => void;
};

/** 溫潤圓角學報時間軸長條圖卡片（18ms 波浪生長、流體切換與懸停精準標記） */
function PublicationTimelineChartComponent({
  publications,
  selectedFilter,
  lang,
  serverYear = 2026,
  onSelectYear,
}: PublicationTimelineChartProps) {
  const [metric, setMetric] = useState<'papers' | 'citations'>('papers');
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [waveFinished, setWaveFinished] = useState(false);

  const chartRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(chartRef, { once: true, margin: '-60px' });
  const reduceMotion = useReducedMotion();
  const currentYear = serverYear;

  const { buckets, minYear, maxYear, peakBucket, totalStarred, maxMetricValue, hasInPress } =
    useMemo(() => {
      const valid = publications.filter(
        (p) => Number.isFinite(p.year) && p.year >= 1900 && p.year <= 2100,
      );
      if (valid.length === 0) {
        return {
          buckets: [] as YearBucket[],
          minYear: 0,
          maxYear: 0,
          peakBucket: null as YearBucket | null,
          totalStarred: 0,
          maxMetricValue: 1,
          hasInPress: false,
        };
      }

      const byYear = new Map<number, YearBucket>();
      let min = Infinity;
      let max = -Infinity;
      let starred = 0;

      for (const p of valid) {
        if (p.year < min) min = p.year;
        if (p.year > max) max = p.year;
        if (p.is_star === '是') starred += 1;

        const existing = byYear.get(p.year);
        if (existing) {
          existing.count += 1;
          if (p.is_star === '是') existing.starredCount += 1;
          existing.citations += p.citations;
        } else {
          byYear.set(p.year, {
            year: p.year,
            count: 1,
            starredCount: p.is_star === '是' ? 1 : 0,
            citations: p.citations,
          });
        }
      }

      const fullBuckets: YearBucket[] = [];
      for (let y = min; y <= max; y += 1) {
        fullBuckets.push(
          byYear.get(y) ?? { year: y, count: 0, starredCount: 0, citations: 0 },
        );
      }

      let peak: YearBucket | null = null;
      let maxVal = 1;
      for (const b of fullBuckets) {
        if (!peak || b.count > peak.count) peak = b;
        const v = metric === 'papers' ? b.count : b.citations;
        if (v > maxVal) maxVal = v;
      }

      return {
        buckets: fullBuckets,
        minYear: min,
        maxYear: max,
        peakBucket: peak,
        totalStarred: starred,
        maxMetricValue: maxVal,
        hasInPress: max > currentYear,
      };
    }, [publications, metric, currentYear]);

  useEffect(() => {
    if (!isInView || waveFinished) return;
    if (reduceMotion) {
      setWaveFinished(true);
      return;
    }
    const totalWaveMs = buckets.length * 18 + 560;
    const timer = window.setTimeout(() => setWaveFinished(true), totalWaveMs);
    return () => window.clearTimeout(timer);
  }, [isInView, waveFinished, reduceMotion, buckets.length]);

  // 手機窄螢幕可橫向捲動時，預設捲至最右側優先呈現近年高產高峰（2011–2027）
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (el.scrollWidth > el.clientWidth + 4) {
      el.scrollLeft = el.scrollWidth - el.clientWidth;
    }
  }, [buckets.length]);

  if (buckets.length < 2) return null;

  const activeYearNum = /^\d{4}$/.test(selectedFilter) ? Number(selectedFilter) : null;
  const inspectedYear = hoveredYear ?? activeYearNum;
  const inspectedBucket = inspectedYear
    ? buckets.find((b) => b.year === inspectedYear) ?? null
    : null;

  const hoveredIndex =
    hoveredYear !== null ? buckets.findIndex((b) => b.year === hoveredYear) : -1;
  const hoveredBucket = hoveredIndex >= 0 ? buckets[hoveredIndex] : null;
  // 採 0%→100% 連續錨點搭配同等比例負向位移，確保最左(1993)與最右(2027)浮動標籤絕不超出裁切
  const hoveredAnchorPct =
    hoveredIndex >= 0 && buckets.length > 1
      ? (hoveredIndex / (buckets.length - 1)) * 100
      : 50;
  const activeIndex =
    activeYearNum !== null ? buckets.findIndex((b) => b.year === activeYearNum) : -1;

  const isZh = lang === 'zh';
  const inPressLabel = isZh ? '預刊' : 'In Press';

  return (
    <div ref={chartRef} className="atlas-card flex h-full flex-col justify-between p-5 sm:p-6">
      <div>
        {/* 頂部標題與單行圓角膠囊切換（鎖定按鈕不換行，寬度不足時整組自然折行） */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div>
              <h3 className="font-editorial text-xl font-semibold text-[var(--app-ink)]">
                {isZh
                  ? `歷年發表與引用軌跡（${minYear}–${maxYear}）`
                  : `Publication & Citation Trajectory (${minYear}–${maxYear})`}
              </h3>
              <p className="mt-1 text-xs text-[var(--app-muted)]">
                {isZh ? '點擊年份長條即可篩選下方著作' : 'Click any year bar to filter below'}
              </p>
            </div>
            {hasInPress ? (
              <span className="shrink-0 whitespace-nowrap rounded-full border border-[var(--app-accent)]/50 bg-[var(--app-accent)]/10 px-2.5 py-0.5 text-xs font-medium text-[var(--app-accent)]">
                {isZh ? `含 ${maxYear} 預刊` : `incl. ${maxYear} In Press`}
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {activeYearNum ? (
              <button
                type="button"
                onClick={() => onSelectYear('All')}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--app-ink)] px-3.5 py-1.5 text-[13.5px] text-[var(--app-bg)] transition-colors hover:bg-[var(--app-accent)]"
              >
                {isZh
                  ? `${activeYearNum} 年${activeYearNum > currentYear ? '（預刊）' : ''}`
                  : `${activeYearNum}${activeYearNum > currentYear ? ' (In Press)' : ''}`}
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}

            <div
              role="group"
              aria-label={isZh ? '圖表指標切換' : 'Timeline metric toggle'}
              className="inline-flex shrink-0 rounded-full border border-[var(--app-rule)] bg-[var(--app-bg)] p-0.5 text-[13.5px]"
            >
              {(['papers', 'citations'] as const).map((mode) => {
                const active = metric === mode;
                const label =
                  mode === 'papers'
                    ? isZh
                      ? '發表篇數'
                      : 'Papers'
                    : isZh
                      ? '年度引用'
                      : 'Citations';
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setWaveFinished(true);
                      setMetric(mode);
                    }}
                    aria-pressed={active}
                    className={`relative shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors ${
                      active
                        ? 'font-semibold text-[var(--app-bg)]'
                        : 'text-[var(--app-muted)] hover:text-[var(--app-ink)]'
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId={reduceMotion ? undefined : 'timeline-metric-pill'}
                        transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                        className="absolute inset-0 rounded-full bg-[var(--app-ink)]"
                      />
                    ) : null}
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 柔和數據讀數條（鎖定最小高度，懸停切換年份不造成畫面跳動） */}
        <div
          className="mb-4 flex min-h-[52px] flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--app-bg)]/70 px-4 py-3 text-sm"
          aria-live="polite"
        >
          {inspectedBucket ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[var(--app-body)]">
              <span className="inline-flex items-center gap-1.5 font-mono text-base font-semibold text-[var(--app-ink)]">
                {inspectedBucket.year}
                {inspectedBucket.year > currentYear ? (
                  <span className="rounded-full bg-[var(--app-accent)]/15 px-2 py-0.5 font-sans text-xs font-medium text-[var(--app-accent)]">
                    {inPressLabel}
                  </span>
                ) : null}
              </span>
              <span>
                {isZh ? '發表 ' : 'Papers '}
                <strong className="font-mono text-[var(--app-ink)]">{inspectedBucket.count}</strong>
              </span>
              <span>
                {isZh ? '通訊 ' : 'Corr. '}
                <strong className="font-mono text-[var(--app-accent)]">
                  {inspectedBucket.starredCount}
                </strong>
              </span>
              <span>
                {isZh ? '引用 ' : 'Cit. '}
                <strong className="font-mono text-[var(--app-ink)]">
                  {inspectedBucket.citations.toLocaleString('en-US')}
                </strong>
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[var(--app-muted)]">
              {peakBucket ? (
                <span>
                  {isZh ? '最高產年度：' : 'Peak: '}
                  <strong className="font-mono text-[var(--app-ink)]">{peakBucket.year}</strong> (
                  {peakBucket.count} {isZh ? '篇' : 'pubs'})
                </span>
              ) : null}
              <span>
                {isZh ? '通訊作者：' : 'Corresponding: '}
                <strong className="font-mono text-[var(--app-accent)]">{totalStarred}</strong>{' '}
                {isZh ? '篇' : 'works'}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--app-muted)]">
            {metric === 'papers' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--app-accent)]" aria-hidden />
                  {isZh ? '通訊作者' : 'Corresponding'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full bg-[var(--app-bar-coauthor)]"
                    aria-hidden
                  />
                  {isZh ? '共同作者' : 'Co-author'}
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--app-accent)]" aria-hidden />
                {isZh ? '年度累計引用' : 'Citations / yr'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 長條圖本體（左側 Y 軸與長條畫布鎖定相同固定高度 h-52 / lg:h-[310px]，確保 0 刻度精準貼齊底線、絕不掉到年份下方） */}
      <div className="mt-1 flex items-start gap-2 pt-1">
        {/* 固定左側 Y 軸刻度：與右側長條區共用完全相同的 pt-8 與繪圖區高度 */}
        <div aria-hidden="true" className="w-10 shrink-0 pt-8">
          <div className="flex h-52 flex-col justify-between text-right font-mono text-[11.5px] text-[var(--app-muted)] [font-variant-numeric:tabular-nums] lg:h-[310px]">
            {[1, 0.5, 0].map((ratio, idx) => (
              <span key={idx} className="leading-none">
                {Math.round(maxMetricValue * ratio).toLocaleString('en-US')}
              </span>
            ))}
          </div>
        </div>

        {/* 右側柱狀繪圖區（桌機滿寬零水平捲軸；手機窄螢幕放寬至 700px 提升點擊準度並加左緣漸層提示） */}
        <div className="relative min-w-0 flex-1">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-20 w-5 bg-gradient-to-r from-[var(--app-surface-card)] to-transparent lg:hidden"
          />
          <div ref={scrollContainerRef} className="overflow-x-auto pb-1 lg:overflow-x-visible">
            <div className="relative min-w-[700px] pt-8 lg:min-w-0">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-7">
              <AnimatePresence>
                {hoveredBucket && hoveredBucket.count > 0 ? (
                  <motion.div
                    key="timeline-floating-marker"
                    initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      left: `${hoveredAnchorPct}%`,
                      x: `${-hoveredAnchorPct}%`,
                    }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 3 }}
                    transition={{ duration: reduceMotion ? 0 : 0.18, ease: EDITORIAL_EASE }}
                    className="absolute top-0 whitespace-nowrap rounded-full border border-[var(--app-ink)] bg-[var(--app-surface-card)] px-3 py-0.5 font-mono text-xs text-[var(--app-ink)] shadow-sm [font-variant-numeric:tabular-nums]"
                  >
                    <span className="font-semibold">{hoveredBucket.year}</span>
                    <span className="mx-1.5 text-[var(--app-muted)]">·</span>
                    <span className="text-[var(--app-accent)]">
                      {metric === 'papers'
                        ? `${hoveredBucket.count} ${isZh ? '篇' : hoveredBucket.count === 1 ? 'pub' : 'pubs'}`
                        : `${hoveredBucket.citations.toLocaleString('en-US')} ${isZh ? '引' : 'cit.'}`}
                    </span>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {/* 柱狀畫布區（虛線格線與長條共享 100% 相同起點與 0 基準底線） */}
            <div className="relative h-52 lg:h-[310px]">
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                {[1, 0.5, 0].map((_, idx) => (
                  <div key={idx} className="h-px w-full border-b border-dashed border-[var(--app-rule)]" />
                ))}
              </div>

              <div
                className="relative z-10 flex h-full items-end gap-[2.5px] sm:gap-[3px]"
                onMouseLeave={() => setHoveredYear(null)}
              >
                {buckets.map((b, idx) => {
                  const value = metric === 'papers' ? b.count : b.citations;
                  const heightPct = value > 0 ? Math.max(6, (value / maxMetricValue) * 100) : 0;
                  const starredRatio = b.count > 0 ? (b.starredCount / b.count) * 100 : 0;
                  const isSelected = activeYearNum === b.year;
                  const isHovered = hoveredYear === b.year;
                  const isEmpty = b.count === 0;
                  const isFutureYear = b.year > currentYear;

                  const targetHeight =
                    isInView || reduceMotion
                      ? value > 0
                        ? `${heightPct}%`
                        : '2px'
                      : '0%';
                  const barTransition = reduceMotion
                    ? { duration: 0 }
                    : waveFinished
                      ? { duration: 0.46, delay: 0, ease: EDITORIAL_EASE }
                      : { duration: 0.52, delay: idx * 0.018, ease: EDITORIAL_EASE };

                  return (
                    <div key={b.year} className="flex h-full min-w-0 flex-1 items-end">
                      <button
                        type="button"
                        disabled={isEmpty}
                        onMouseEnter={() => setHoveredYear(b.year)}
                        onFocus={() => setHoveredYear(b.year)}
                        onBlur={() => setHoveredYear(null)}
                        onClick={() => onSelectYear(isSelected ? 'All' : String(b.year))}
                        aria-label={
                          isZh
                            ? `${b.year} 年${isFutureYear ? '（預刊）' : ''}：${b.count} 篇論文，${b.citations} 次引用`
                            : `${b.year}${isFutureYear ? ' (In Press)' : ''}: ${b.count} ${b.count === 1 ? 'paper' : 'papers'}, ${b.citations} ${b.citations === 1 ? 'citation' : 'citations'}`
                        }
                        aria-pressed={isSelected}
                        className={`group flex h-full w-full items-end justify-center rounded-t-[4px] pt-1 focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] ${
                          isEmpty ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      >
                        {isEmpty ? (
                          <span className="h-px w-full bg-[var(--app-rule)]" />
                        ) : isFutureYear ? (
                          <motion.span
                            initial={reduceMotion ? false : { height: '0%' }}
                            animate={{ height: targetHeight }}
                            transition={barTransition}
                            className={`block w-full rounded-t-[4px] border border-dashed border-[var(--app-accent)] transition-colors duration-150 ${
                              isSelected
                                ? 'bg-[var(--app-accent)]/35'
                                : isHovered
                                  ? 'bg-[var(--app-accent)]/20'
                                  : 'bg-[var(--app-hover)]'
                            }`}
                          />
                        ) : metric === 'papers' ? (
                          <motion.span
                            initial={reduceMotion ? false : { height: '0%' }}
                            animate={{ height: targetHeight }}
                            transition={barTransition}
                            className={`relative flex w-full flex-col justify-end overflow-hidden rounded-t-[4px] transition-colors duration-150 ${
                              isSelected
                                ? 'bg-[var(--app-bar-coauthor-hover)] ring-1 ring-[var(--app-ink)]'
                                : isHovered
                                  ? 'bg-[var(--app-bar-coauthor-hover)]'
                                  : 'bg-[var(--app-bar-coauthor)]'
                            }`}
                          >
                            {b.starredCount > 0 ? (
                              <motion.span
                                animate={{ height: `${starredRatio}%` }}
                                transition={
                                  reduceMotion
                                    ? { duration: 0 }
                                    : { duration: 0.42, ease: EDITORIAL_EASE }
                                }
                                className={`block w-full transition-colors duration-150 ${
                                  isSelected
                                    ? 'bg-[var(--app-ink)]'
                                    : 'bg-[var(--app-accent)] group-hover:bg-[var(--app-ink)]'
                                }`}
                              />
                            ) : null}
                          </motion.span>
                        ) : (
                          <motion.span
                            initial={reduceMotion ? false : { height: '0%' }}
                            animate={{ height: targetHeight }}
                            transition={barTransition}
                            className={`block w-full rounded-t-[4px] transition-colors duration-150 ${
                              isSelected || isHovered
                                ? 'bg-[var(--app-ink)]'
                                : 'bg-[var(--app-accent)]'
                            }`}
                          />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 獨立於 0 基線下方的 X 軸年份標籤列（左右端點貼齊邊界、過近刻度自動避讓，徹底消除桌機多餘捲軸與年份相撞） */}
            <div className="relative mt-2 h-5 w-full select-none">
              {buckets.map((b, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === buckets.length - 1;
                const isSelected = activeYearNum === b.year;
                const isFutureYear = b.year > currentYear;

                const isFiveYearTick =
                  b.year % 5 === 0 && idx >= 3 && idx <= buckets.length - 4;
                const tooCloseToSelected =
                  !isSelected && activeIndex >= 0 && Math.abs(idx - activeIndex) <= 2;

                const showLabel = isSelected || ((isFirst || isLast || isFiveYearTick) && !tooCloseToSelected);
                if (!showLabel) return null;

                const centerPct = ((idx + 0.5) / buckets.length) * 100;
                const positionStyle: React.CSSProperties = isFirst
                  ? { left: 0 }
                  : isLast
                    ? { right: 0 }
                    : { left: `${centerPct}%`, transform: 'translateX(-50%)' };

                return (
                  <span
                    key={b.year}
                    style={positionStyle}
                    className={`absolute top-0 whitespace-nowrap font-mono text-[11px] leading-none [font-variant-numeric:tabular-nums] ${
                      isSelected
                        ? 'font-bold text-[var(--app-ink)]'
                        : isFutureYear
                          ? 'font-medium text-[var(--app-accent)]'
                          : 'text-[var(--app-muted)]'
                    }`}
                  >
                    {b.year}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
        </div>
      </div>
      <p className="mt-2 text-right font-mono text-[11px] text-[var(--app-muted)] lg:hidden">
        {isZh
          ? `← 左右滑動檢視 ${minYear}–${maxYear} 完整年份`
          : `← Swipe horizontally for ${minYear}–${maxYear}`}
      </p>
    </div>
  );
}

export const PublicationTimelineChart = memo(PublicationTimelineChartComponent);
