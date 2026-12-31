'use client';

import React, { memo, useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { EDITORIAL_EASE } from './EditorialMotion';

type RadialRankGaugeProps = {
  universityRank: string;
  /** 保留既有屬性介面相容性；近五年 H-Index 佔比由右側橫向進度條獨立呈現，避免圓環弧長被誤讀為排名百分比 */
  ratio?: number;
  accentColor?: string;
  label: string;
};

/** 機構全校排名圓形徽章（完整對稱外環＋權威襯線名次，不以部分圓弧混淆排名語意） */
function RadialRankGaugeComponent({
  universityRank,
  accentColor = '#F3DF87',
  label,
}: RadialRankGaugeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef, { once: true, amount: 0.05 });
  const reduceMotion = useReducedMotion();

  const glowId = `gauge-glow-${universityRank}`;

  return (
    <div ref={containerRef} className="relative flex shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 150 150"
        className="h-40 w-40 overflow-visible sm:h-44 sm:w-44"
        role="img"
        aria-label={`${label} #${universityRank}`}
      >
        <defs>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* 中央柔和光暈底 */}
        <circle cx="75" cy="75" r="70" fill={`url(#${glowId})`} />

        {/* 緩慢順時針旋轉之外圈細虛線紀念軌道環與軌道微點 */}
        <g className="animate-slow-orbit origin-[75px_75px]">
          <circle
            cx="75"
            cy="75"
            r="66"
            fill="none"
            stroke={accentColor}
            strokeOpacity="0.38"
            strokeWidth="1.25"
            strokeDasharray="3 5"
          />
          <circle cx="75" cy="9" r="2.8" fill={accentColor} fillOpacity="0.92" />
        </g>

        {/* 逆時針慢轉內層微刻度環 */}
        <g className="animate-slow-orbit-reverse origin-[75px_75px]">
          <circle
            cx="75"
            cy="75"
            r="61"
            fill="none"
            stroke={accentColor}
            strokeOpacity="0.22"
            strokeWidth="1"
            strokeDasharray="1 7"
          />
        </g>
        {/* 完整實線內環 */}
        <motion.circle
          cx="75"
          cy="75"
          r="56"
          fill="#1B2D26"
          stroke={accentColor}
          strokeWidth="3.5"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0.35, scale: 0.94 }}
          animate={{ opacity: isInView || reduceMotion ? 1 : 0.35, scale: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.48, ease: EDITORIAL_EASE }}
          style={{ transformOrigin: '75px 75px' }}
        />
        <text
          x="75"
          y="49"
          textAnchor="middle"
          className="fill-[#A7C4B8] font-mono text-[8.5px] uppercase tracking-[0.14em]"
        >
          AD SCIENTIFIC
        </text>
        <text
          x="75"
          y="86"
          textAnchor="middle"
          className="font-editorial fill-[#F4F1EA] text-[38px] font-bold"
        >
          #{universityRank}
        </text>
        <text
          x="75"
          y="108"
          textAnchor="middle"
          className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em]"
          fill={accentColor}
        >
          {label}
        </text>
      </svg>
    </div>
  );
}

export const RadialRankGauge = memo(RadialRankGaugeComponent);
