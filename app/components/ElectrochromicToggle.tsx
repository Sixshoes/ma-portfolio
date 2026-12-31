'use client';

import React, { useCallback, useId, useState } from 'react';
import { useReducedMotion } from 'motion/react';

type ElectrochromicToggleProps = {
  isDark: boolean;
  lang: 'en' | 'zh';
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
};

/**
 * 精密建築專刊風日食／新月晝夜切換鈕：
 * - 維持與搜尋鈕一致的 rounded-lg 外框與尺寸（手機 44×44px、桌機 36×36px）
 * - 以 SVG 遮罩平滑變形演繹「日蝕日冕 ↔ 弦月星芒」，點擊觸發外擴細框光暈
 */
export function ElectrochromicToggle({
  isDark,
  lang,
  onToggle,
}: ElectrochromicToggleProps) {
  const reduceMotion = useReducedMotion() === true;
  const rawId = useId();
  const maskId = `eclipse-mask-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [pulseKey, setPulseKey] = useState(0);
  const isZh = lang === 'zh';

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!reduceMotion) {
        setPulseKey((k) => k + 1);
      }
      onToggle(e);
    },
    [onToggle, reduceMotion],
  );

  const label = isDark
    ? isZh
      ? '切換為晝讀淺色模式'
      : 'Switch to light mode'
    : isZh
      ? '切換為夜讀深色模式'
      : 'Switch to dark mode';

  const easeTransition = reduceMotion
    ? 'transition-[opacity,color] duration-150'
    : 'transition-[transform,opacity,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]';

  const maskTransition = reduceMotion
    ? ''
    : 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]';

  return (
    <button
      type="button"
      data-theme-toggle="true"
      aria-pressed={isDark}
      aria-label={label}
      title={label}
      onClick={handleClick}
      className={`group relative inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--app-rule)] bg-[var(--app-surface-card)]/80 text-[var(--app-ink)] transition-colors duration-200 lg:h-9 lg:w-9 ${
        reduceMotion ? '' : 'active:scale-[0.93]'
      } ${
        isDark
          ? 'hover:border-[#F3DF87]/70 hover:bg-[#F3DF87]/10'
          : 'hover:border-[var(--app-accent)] hover:bg-[var(--app-hover)]'
      }`}
    >
      {pulseKey > 0 && !reduceMotion ? (
        <>
          <span
            key={`inner-${pulseKey}`}
            aria-hidden="true"
            className={`animate-aperture-glint pointer-events-none absolute -inset-[1px] rounded-lg border ${
              isDark ? 'border-[#F3DF87]/85' : 'border-[#1B4965]/80'
            }`}
          />
          <span
            key={`outer-${pulseKey}`}
            aria-hidden="true"
            className={`animate-aperture-glint-outer pointer-events-none absolute -inset-[2px] rounded-lg border ${
              isDark ? 'border-[#6ED3F7]/70' : 'border-[#C88A2B]/75'
            }`}
          />
        </>
      ) : null}

      <span
        aria-hidden="true"
        className={`relative flex h-[20px] w-[20px] items-center justify-center ${
          reduceMotion
            ? ''
            : `transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isDark ? 'group-hover:rotate-[22deg]' : 'group-hover:-rotate-12'
              }`
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className={`h-[20px] w-[20px] overflow-visible ${easeTransition} ${
            isDark
              ? 'text-[#F3DF87]'
              : 'text-[var(--app-ink)] group-hover:text-[var(--app-accent)]'
          }`}
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <mask id={maskId}>
              <rect x="0" y="0" width="24" height="24" fill="white" />
              <g
                className={maskTransition}
                style={{
                  transform: isDark ? 'translate(9px, -7px)' : 'translate(0px, 0px)',
                }}
              >
                <circle cx="16.4" cy="8.2" r="5.8" fill="black" />
              </g>
            </mask>
          </defs>

          {/* 太陽本體／弦月核心（同一圓盤透過遮罩平移與縮放變形） */}
          <circle
            cx="12"
            cy="12"
            r="6.8"
            fill="currentColor"
            mask={`url(#${maskId})`}
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '12px 12px',
              transform: isDark ? 'scale(0.64)' : 'scale(1)',
            }}
          />

          {/* 八道精密日冕光芒 */}
          <g
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '12px 12px',
              transform: isDark ? 'scale(1) rotate(0deg)' : 'scale(0.35) rotate(-45deg)',
              opacity: isDark ? 1 : 0,
            }}
          >
            <line x1="12" y1="2.6" x2="12" y2="4.8" />
            <line x1="12" y1="19.2" x2="12" y2="21.4" />
            <line x1="2.6" y1="12" x2="4.8" y2="12" />
            <line x1="19.2" y1="12" x2="21.4" y2="12" />
            <line x1="17.09" y1="6.91" x2="18.65" y2="5.35" />
            <line x1="6.91" y1="17.09" x2="5.35" y2="18.65" />
            <line x1="6.91" y1="6.91" x2="5.35" y2="5.35" />
            <line x1="17.09" y1="17.09" x2="18.65" y2="18.65" />
          </g>

          {/* 兩顆四角暮星（弦月模式下亮起） */}
          <g
            fill="currentColor"
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '17.6px 4.8px',
              transform: isDark ? 'scale(0.25) rotate(25deg)' : 'scale(1) rotate(0deg)',
              opacity: isDark ? 0 : 0.92,
            }}
          >
            <path d="M18.6 4.2 L19.1 5.6 L20.5 6.1 L19.1 6.6 L18.6 8 L18.1 6.6 L16.7 6.1 L18.1 5.6 Z" />
            <path d="M15.6 2.1 L15.95 2.85 L16.7 3.2 L15.95 3.55 L15.6 4.3 L15.25 3.55 L14.5 3.2 L15.25 2.85 Z" />
          </g>
        </svg>
      </span>
    </button>
  );
}
