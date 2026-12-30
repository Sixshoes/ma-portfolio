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
};

/** 純 SVG 礦物圖鑑互斥六區互動環狀圖（總和精準對齊全站總篇數，雙版皆符合 WCAG 對比度） */
function DomainDonutChartComponent({
  publications,
  lang,
  activeDomainId,
  onSelectDomain,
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

  return (
    <div className="flex flex-col items-center">
      {/* 環狀圖主視覺 */}
      <div className="relative flex items-center justify-center">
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

      {/* 圓角膠囊式互斥分類圖例（總和精準對齊圓心總篇數） */}
      <div className="mt-4 flex w-full flex-wrap justify-center gap-1.5">
        {segments.map((seg) => {
          const isFocused = focusedId === seg.domain.id;
          return (
            <button
              key={seg.domain.id}
              type="button"
              aria-pressed={activeDomainId === seg.domain.id}
              onMouseEnter={() => setHoveredId(seg.domain.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(seg.domain.id)}
              onBlur={() => setHoveredId(null)}
              onClick={() => onSelectDomain(seg.domain.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs transition-all duration-200 ${
                isFocused
                  ? 'border-[var(--app-ink)] bg-[var(--app-hover)] font-semibold text-[var(--app-ink)]'
                  : 'border-[var(--app-rule)] bg-[var(--app-bg)]/60 text-[var(--app-body)] hover:border-[var(--app-ink)]'
              }`}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: seg.domain.color }}
                aria-hidden
              />
              <span>
                {isZh ? seg.domain.labelZh : seg.domain.labelEn.replace(' Materials', '')}
              </span>
              <span className="font-mono text-xs text-[var(--app-muted)] [font-variant-numeric:tabular-nums]">
                {seg.count}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-2.5 text-center text-xs text-[var(--app-muted)]">
        {isZh
          ? '點擊領域可篩選下方著作 · 依首要應用互斥歸類'
          : 'Click any domain to filter below · Mutually exclusive primary classification'}
      </p>
    </div>
  );
}

export const DomainDonutChart = memo(DomainDonutChartComponent);
