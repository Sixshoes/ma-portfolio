'use client';

import React, { useCallback, useId, useState } from 'react';
import { useReducedMotion } from 'motion/react';

type ElectrochromicToggleProps = {
  isDark: boolean;
  lang: 'en' | 'zh';
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
};

const CARDINAL_ANGLES = [0, 90, 180, 270] as const;
const DIAGONAL_ANGLES = [45, 135, 225, 315] as const;

/**
 * 精密鐘錶光學儀器風日食／新月晝夜切換鈕：
 * - 維持與搜尋鈕一致的 rounded-lg 外框與尺寸，加入階梯式內框倒角與環境光槽
 * - 以雙層金屬／月岩漸層 SVG 遮罩平滑演繹「日蝕漸尖星芒 ↔ 弦月三星星圖」
 * - 點擊時同步觸發內槽光子脈衝與外擴雙層細框光暈，全程零 SVG 濾鏡模糊負擔
 */
export function ElectrochromicToggle({
  isDark,
  lang,
  onToggle,
}: ElectrochromicToggleProps) {
  const reduceMotion = useReducedMotion() === true;
  const rawId = useId();
  const idPrefix = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const maskId = `eclipse-mask-${idPrefix}`;
  const lunarFillId = `lunar-fill-${idPrefix}`;
  const lunarRimId = `lunar-rim-${idPrefix}`;
  const solarFillId = `solar-fill-${idPrefix}`;
  const solarRayId = `solar-ray-${idPrefix}`;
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
    ? 'transition-opacity duration-150'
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
      className={`group relative inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-[border-color,background-color,box-shadow,transform] duration-200 lg:h-9 lg:w-9 ${
        reduceMotion ? '' : 'active:scale-[0.93]'
      } ${
        isDark
          ? 'border-[#F3DF87]/28 bg-[linear-gradient(180deg,rgba(28,36,44,0.94)_0%,rgba(14,22,29,0.96)_100%)] text-[#F3DF87] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),inset_0_-1px_2px_rgba(0,0,0,0.5),0_1px_3px_rgba(0,0,0,0.35)] hover:border-[#F3DF87]/75 hover:shadow-[inset_0_1px_0_rgba(243,223,135,0.2),0_2px_10px_rgba(243,223,135,0.2)]'
          : 'border-[var(--app-rule)] bg-[linear-gradient(180deg,rgba(255,255,255,0.92)_0%,rgba(244,239,228,0.86)_100%)] text-[var(--app-ink)] shadow-[inset_0_1px_0_rgba(255,255,255,0.92),inset_0_-1px_2px_rgba(27,73,101,0.06),0_1px_2px_rgba(17,19,21,0.05)] hover:border-[#1B4965]/70 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_rgba(27,73,101,0.14)]'
      }`}
    >
      {/* 內框階梯倒角、環境光槽與點擊內腔光子脈衝 */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[1px] overflow-hidden rounded-[7px]"
      >
        <span
          className={`absolute inset-[2px] rounded-[5px] border transition-colors duration-300 ${
            isDark
              ? 'border-[#F3DF87]/[0.11] group-hover:border-[#F3DF87]/24'
              : 'border-[#1B4965]/[0.08] group-hover:border-[#1B4965]/18'
          }`}
        />
        <span
          className="absolute inset-0 opacity-65 transition-opacity duration-300 group-hover:opacity-100"
          style={{
            background: isDark
              ? 'radial-gradient(circle at 50% 50%, rgba(243,223,135,0.2) 0%, rgba(200,138,43,0.07) 54%, transparent 80%)'
              : 'radial-gradient(circle at 50% 45%, rgba(27,73,101,0.09) 0%, rgba(200,138,43,0.05) 56%, transparent 78%)',
          }}
        />
        {pulseKey > 0 && !reduceMotion ? (
          <span
            key={`flash-${pulseKey}`}
            className="animate-aperture-flash absolute inset-0"
            style={{
              background: isDark
                ? 'radial-gradient(circle, rgba(243,223,135,0.55) 0%, rgba(110,211,247,0.22) 55%, transparent 76%)'
                : 'radial-gradient(circle, rgba(200,138,43,0.34) 0%, rgba(27,73,101,0.18) 55%, transparent 76%)',
            }}
          />
        ) : null}
      </span>

      {/* 外擴雙層精密光圈細框 */}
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
        className={`relative flex h-[22px] w-[22px] items-center justify-center ${
          reduceMotion
            ? ''
            : `transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isDark ? 'group-hover:rotate-[20deg]' : 'group-hover:-rotate-[10deg]'
              }`
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-[22px] w-[22px] overflow-visible"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <mask id={maskId}>
              <rect x="0" y="0" width="24" height="24" fill="white" />
              <g
                className={maskTransition}
                style={{
                  transform: isDark ? 'translate(9.5px, -7.5px)' : 'translate(0px, 0px)',
                }}
              >
                <circle cx="16.3" cy="8.1" r="5.55" fill="black" />
              </g>
            </mask>

            <linearGradient id={lunarFillId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#245B7C" />
              <stop offset="52%" stopColor="#163A52" />
              <stop offset="100%" stopColor="#0E2332" />
            </linearGradient>

            <linearGradient id={lunarRimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,250,235,0.62)" />
              <stop offset="100%" stopColor="rgba(200,138,43,0.18)" />
            </linearGradient>

            <radialGradient id={solarFillId} cx="40%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#FFFCE6" />
              <stop offset="55%" stopColor="#F3DF87" />
              <stop offset="100%" stopColor="#C99535" />
            </radialGradient>

            <linearGradient id={solarRayId} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#E5B856" />
              <stop offset="100%" stopColor="#FFF6CC" />
            </linearGradient>
          </defs>

          {/* 精密天文分度虛線外環 */}
          <circle
            cx="12"
            cy="12"
            r="10.4"
            stroke={isDark ? '#F3DF87' : '#1B4965'}
            strokeWidth="0.65"
            strokeDasharray="1.15 2.45"
            strokeLinecap="round"
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '12px 12px',
              transform: isDark ? 'rotate(0deg)' : 'rotate(-35deg)',
              opacity: isDark ? 0.36 : 0.24,
            }}
          />

          {/* 太陽日冕光球細環 */}
          <circle
            cx="12"
            cy="12"
            r="5.25"
            stroke="#F3DF87"
            strokeWidth="0.65"
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '12px 12px',
              transform: isDark ? 'scale(1)' : 'scale(0.58)',
              opacity: isDark ? 0.48 : 0,
            }}
          />

          {/* 同一遮罩下平滑變形之弦月與日冕核心 */}
          <g
            mask={`url(#${maskId})`}
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '12px 12px',
              transform: isDark ? 'scale(0.6)' : 'scale(1)',
            }}
          >
            <circle
              cx="12"
              cy="12"
              r="6.8"
              fill={`url(#${lunarFillId})`}
              className={reduceMotion ? 'transition-opacity duration-150' : 'transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'}
              style={{ opacity: isDark ? 0 : 1 }}
            />
            <circle
              cx="12"
              cy="12"
              r="6.25"
              stroke={`url(#${lunarRimId})`}
              strokeWidth="0.65"
              className={reduceMotion ? 'transition-opacity duration-150' : 'transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'}
              style={{ opacity: isDark ? 0 : 1 }}
            />
            <circle
              cx="12"
              cy="12"
              r="6.8"
              fill={`url(#${solarFillId})`}
              className={reduceMotion ? 'transition-opacity duration-150' : 'transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'}
              style={{ opacity: isDark ? 1 : 0 }}
            />
          </g>

          {/* 四道主方向漸尖日冕光芒 */}
          <g
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '12px 12px',
              transform: isDark ? 'scale(1) rotate(0deg)' : 'scale(0.32) rotate(-45deg)',
              opacity: isDark ? 1 : 0,
            }}
          >
            {CARDINAL_ANGLES.map((angle) => (
              <path
                key={angle}
                d="M12 5.85 L12.8 5.05 L12 2.65 L11.2 5.05 Z"
                fill={`url(#${solarRayId})`}
                transform={angle === 0 ? undefined : `rotate(${angle} 12 12)`}
              />
            ))}
          </g>

          {/* 四道次方向斜角細光芒 */}
          <g
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '12px 12px',
              transform: isDark ? 'scale(1) rotate(0deg)' : 'scale(0.32) rotate(-45deg)',
              opacity: isDark ? 0.88 : 0,
              transitionDelay: !reduceMotion && isDark ? '45ms' : '0ms',
            }}
          >
            {DIAGONAL_ANGLES.map((angle) => (
              <path
                key={angle}
                d="M12 5.55 L12.58 4.95 L12 3.35 L11.42 4.95 Z"
                fill="#E5B95C"
                transform={`rotate(${angle} 12 12)`}
              />
            ))}
          </g>

          {/* 雙色三星暮色星圖（淺色模式亮起） */}
          <g
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '17.7px 5.7px',
              transform: isDark ? 'scale(0.28) rotate(25deg)' : 'scale(1) rotate(0deg)',
              opacity: isDark ? 0 : 1,
            }}
          >
            <path
              d="M17.7 3.55 L18.26 5.14 L19.85 5.7 L18.26 6.26 L17.7 7.85 L17.14 6.26 L15.55 5.7 L17.14 5.14 Z"
              fill="#C88A2B"
              className={reduceMotion ? '' : 'transition-transform duration-300 group-hover:scale-110'}
              style={{
                transformBox: 'view-box',
                transformOrigin: '17.7px 5.7px',
              }}
            />
          </g>

          <g
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '14.3px 3.2px',
              transform: isDark ? 'scale(0.25) rotate(20deg)' : 'scale(1) rotate(0deg)',
              opacity: isDark ? 0 : 0.94,
              transitionDelay: !reduceMotion && !isDark ? '45ms' : '0ms',
            }}
          >
            <path
              d="M14.3 1.95 L14.64 2.86 L15.55 3.2 L14.64 3.54 L14.3 4.45 L13.96 3.54 L13.05 3.2 L13.96 2.86 Z"
              fill="#1B4965"
            />
          </g>

          <circle
            cx="19.6"
            cy="9.5"
            r="0.72"
            fill="#C88A2B"
            className={easeTransition}
            style={{
              transformBox: 'view-box',
              transformOrigin: '19.6px 9.5px',
              transform: isDark ? 'scale(0.2)' : 'scale(1)',
              opacity: isDark ? 0 : 0.82,
              transitionDelay: !reduceMotion && !isDark ? '85ms' : '0ms',
            }}
          />
        </svg>
      </span>
    </button>
  );
}
