'use client';

import React, { memo, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { Publication } from '@/lib/publications';
import { computeDonutDomainStats } from '@/lib/researchDomains';
import { useTheme } from '@/app/ThemeContext';
import { EDITORIAL_EASE } from './EditorialMotion';

type DomainDonutChartProps = {
  publications: Publication[];
  lang: 'en' | 'zh';
  activeDomainId: string | null;
  onSelectDomain: (domainId: string) => void;
  layout?: 'vertical' | 'horizontal';
};

/** 純 SVG 礦物圖鑑互斥六區互動環狀圖（總和精準對齊全站總篇數，雙版皆符合 WCAG 對比度） */
function DomainDonutChartComponent({
  publications,
  lang,
  activeDomainId,
  onSelectDomain,
  layout = 'horizontal',
}: DomainDonutChartProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const reduceMotion = useReducedMotion();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const isZh = lang === 'zh';

  const { segments, totalTagged } = useMemo(() => {
    const stats = computeDonutDomainStats(publications).filter((s) => s.count > 0);
    const rawTotal = stats.reduce((sum, s) => sum + s.count, 0);
    const divisor = rawTotal || 1;
    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    const gap = 4.2;

    let offset = 0;
    const built = stats.map((entry) => {
      const share = entry.count / divisor;
      const rawLength = share * circumference;
      const dashLength = Math.max(4, rawLength - gap);
      const startOffset = offset;
      offset += rawLength;
      return {
        ...entry,
        sharePct: Math.round(share * 100),
        dashLength,
        circumference,
        startOffset,
      };
    });

    return { segments: built, totalTagged: rawTotal };
  }, [publications]);

  const focusedId = hoveredId ?? activeDomainId;
  const focused = segments.find((s) => s.domain.id === focusedId) ?? null;

  const isHorizontal = layout === 'horizontal';

  return (
    <div
      className={
        isHorizontal
          ? 'flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8'
          : 'flex flex-col items-center'
      }
    >
      {/* 環狀圖主視覺 */}
      <div className="relative flex shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 180 180"
          className="h-44 w-44 overflow-visible sm:h-48 sm:w-48"
          role="img"
          aria-label={isZh ? '六大研究領域論文產出佔比環狀圖' : 'Research domain output distribution donut chart'}
        >
          {/* 基底淡軌道 */}
          <circle
            cx="90"
            cy="90"
            r="64"
            fill="none"
            stroke="var(--app-rule)"
            strokeOpacity="0.45"
            strokeWidth="16"
          />

          <g transform="rotate(-90 90 90)" aria-hidden="true">
            {segments.map((seg, idx) => {
              const isFocused = focusedId === seg.domain.id;
              const isDimmed = Boolean(focusedId && !isFocused);
              return (
                <motion.circle
                  key={seg.domain.id}
                  cx="90"
                  cy="90"
                  r="64"
                  fill="none"
                  stroke={seg.domain.color}
                  strokeLinecap="round"
                  strokeDashoffset={-seg.startOffset}
                  initial={
                    reduceMotion
                      ? { strokeDasharray: `${seg.dashLength} ${seg.circumference}` }
                      : { strokeDasharray: `0 ${seg.circumference}` }
                  }
                  animate={{
                    strokeDasharray: `${seg.dashLength} ${seg.circumference}`,
                    strokeWidth: isFocused ? 20 : 15,
                    opacity: isDimmed ? 0.36 : 1,
                  }}
                  transition={{
                    strokeDasharray: {
                      duration: reduceMotion ? 0 : 0.85,
                      delay: reduceMotion ? 0 : 0.15 + idx * 0.08,
                      ease: EDITORIAL_EASE,
                    },
                    strokeWidth: { duration: 0.22, ease: EDITORIAL_EASE },
                    opacity: { duration: 0.22 },
                  }}
                  onMouseEnter={() => setHoveredId(seg.domain.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onSelectDomain(seg.domain.id)}
                  className="cursor-pointer outline-none"
                />
              );
            })}
          </g>
        </svg>

        {/* 中央動態焦點讀數（允許雙行自然換行，消除 2D... 截斷） */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          {focused ? (
            <>
              <span
                className="font-mono text-[11.5px] font-semibold uppercase tracking-wider"
                style={{
                  color: isDark
                    ? focused.domain.chalkColor
                    : focused.domain.color === '#C88A2B'
                      ? '#8A560B'
                      : focused.domain.color,
                }}
              >
                {focused.domain.roman} · {focused.sharePct}%
              </span>
              <span className="font-editorial text-2xl font-bold leading-tight text-[var(--app-ink)] [font-variant-numeric:tabular-nums] sm:text-[1.75rem]">
                {focused.count}
              </span>
              <span className="mt-0.5 max-w-[116px] text-[11.5px] font-medium leading-[1.2] text-[var(--app-muted)]">
                {isZh
                  ? focused.domain.labelZh
                  : focused.domain.labelEn.replace(' Materials', '')}
              </span>
            </>
          ) : (
            <>
              <span className="font-mono text-[11.5px] uppercase tracking-wider text-[var(--app-muted)]">
                {isZh ? '全站收錄' : 'ALL WORKS'}
              </span>
              <span className="font-editorial mt-0.5 text-3xl font-bold text-[var(--app-ink)] [font-variant-numeric:tabular-nums]">
                {totalTagged}
              </span>
              <span className="text-xs text-[var(--app-muted)]">
                {isZh ? '篇著作' : 'works'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* 細線分隔之六大互斥研究領域索引表（零膠囊雜訊、精準對齊圓心總篇數） */}
      <div className={isHorizontal ? 'w-full min-w-0 flex-1' : 'mt-5 w-full'}>
        <div className="divide-y divide-[var(--app-rule)]/65 border-y border-[var(--app-rule)]/65">
          {segments.map((seg) => {
            const isFocused = focusedId === seg.domain.id;
            const isPressed = activeDomainId === seg.domain.id;
            return (
              <button
                key={seg.domain.id}
                type="button"
                aria-pressed={isPressed}
                onMouseEnter={() => setHoveredId(seg.domain.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(seg.domain.id)}
                onBlur={() => setHoveredId(null)}
                onClick={() => onSelectDomain(seg.domain.id)}
                className={`flex min-h-[36px] w-full items-center gap-2.5 rounded-sm px-2 py-1.5 text-left text-xs transition-colors sm:text-[13px] ${
                  isFocused || isPressed
                    ? 'bg-[var(--app-hover)] font-semibold text-[var(--app-ink)]'
                    : 'text-[var(--app-body)] hover:bg-[var(--app-hover)]/60 hover:text-[var(--app-ink)]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.domain.color }}
                  aria-hidden
                />
                <span className="w-5 shrink-0 font-mono text-[11px] text-[var(--app-muted)]">
                  {seg.domain.roman}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {isZh ? seg.domain.labelZh : seg.domain.labelEn.replace(' Materials', '')}
                </span>
                <span className="shrink-0 font-mono text-xs text-[var(--app-muted)] [font-variant-numeric:tabular-nums]">
                  {seg.count}
                </span>
              </button>
            );
          })}
        </div>

        <p
          className={`mt-2.5 text-xs text-[var(--app-muted)] ${
            isHorizontal ? 'text-center sm:text-left' : 'text-center'
          }`}
        >
          {isZh
            ? '點擊領域可篩選下方著作 · 依首要應用互斥歸類'
            : 'Click any domain to filter below · Mutually exclusive primary classification'}
        </p>
      </div>
    </div>
  );
}

export const DomainDonutChart = memo(DomainDonutChartComponent);
