'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

type ElectrochromicToggleProps = {
  isDark: boolean;
  lang: 'en' | 'zh';
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
};

let activeBurstCleanup: (() => void) | null = null;

/**
 * 局部 280×280px Li⁺ 離子擴散光環畫布：
 * - 僅覆蓋按鈕周圍區域大幅降低繪圖頻寬
 * - 零迴圈內 save/restore，連點自動取消前一波避免疊加掉幀
 */
function triggerIonBurst(originX: number, originY: number, toDark: boolean) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  activeBurstCleanup?.();

  const boxSize = 280;
  const half = boxSize / 2;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(boxSize * dpr);
  canvas.height = Math.round(boxSize * dpr);
  canvas.style.cssText = [
    'position:fixed',
    `left:${Math.round(originX - half)}px`,
    `top:${Math.round(originY - half)}px`,
    `width:${boxSize}px`,
    `height:${boxSize}px`,
    'pointer-events:none',
    'z-index:100002',
    'will-change:transform',
  ].join(';');
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';

  type Particle = {
    angle: number;
    speed: number;
    startR: number;
    swirl: number;
    color: string;
    size: number;
  };

  const count = 16;
  const palette = toDark
    ? ['#F3DF87', '#7FB3D5', '#E8C563', '#BFDDF2']
    : ['#C88A2B', '#1B4965', '#E0B44A', '#5C8EB3'];

  const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
    angle: (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.24,
    speed: 58 + Math.random() * 58,
    startR: 12 + Math.random() * 6,
    swirl: (i % 2 === 0 ? 1 : -1) * (0.24 + Math.random() * 0.28),
    color: palette[i % palette.length],
    size: 1.5 + Math.random() * 1.3,
  }));

  const duration = 580;
  const start = performance.now();
  let rafId = 0;
  let timerId = 0;
  let cleaned = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    if (timerId) window.clearTimeout(timerId);
    canvas.remove();
    if (activeBurstCleanup === cleanup) activeBurstCleanup = null;
  };
  activeBurstCleanup = cleanup;

  const ringStrokeBase = toDark ? '127,179,213' : '200,138,43';

  const draw = (now: number) => {
    if (cleaned) return;
    const t = Math.min(1, (now - start) / duration);
    const easeOut = 1 - Math.pow(1 - t, 3);
    ctx.clearRect(0, 0, boxSize, boxSize);

    // 兩圈錯峰細緻光學干涉擴散環
    ctx.globalAlpha = 1;
    const r1 = 16 + easeOut * 102;
    const a1 = (1 - t) * (1 - t) * 0.45;
    ctx.strokeStyle = `rgba(${ringStrokeBase},${a1})`;
    ctx.lineWidth = 1.5 - t * 0.8;
    ctx.beginPath();
    ctx.arc(half, half, r1, 0, Math.PI * 2);
    ctx.stroke();

    if (t > 0.14) {
      const t2 = Math.min(1, (t - 0.14) / 0.86);
      const ease2 = 1 - Math.pow(1 - t2, 3);
      const r2 = 12 + ease2 * 76;
      const a2 = (1 - t2) * (1 - t2) * 0.34;
      ctx.strokeStyle = `rgba(${ringStrokeBase},${a2})`;
      ctx.lineWidth = 1.1 - t2 * 0.5;
      ctx.beginPath();
      ctx.arc(half, half, r2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 16 顆 Li⁺ 離子旋散微拖尾（零 save/restore 開銷）
    const pAlpha = Math.pow(1 - t, 1.75) * 0.94;
    ctx.globalAlpha = pAlpha;
    const prevT = Math.max(0, t - 0.09);
    const prevEase = 1 - Math.pow(1 - prevT, 3);

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const dist = p.startR + easeOut * p.speed;
      const curA = p.angle + easeOut * p.swirl;
      const pDist = p.startR + prevEase * p.speed;
      const prevA = p.angle + prevEase * p.swirl;

      const x = half + Math.cos(curA) * dist;
      const y = half + Math.sin(curA) * dist;
      const px = half + Math.cos(prevA) * pDist;
      const py = half + Math.sin(prevA) * pDist;

      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * 0.85;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();

      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, p.size * (1 - t * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }

    if (t < 1) {
      rafId = window.requestAnimationFrame(draw);
    } else {
      cleanup();
    }
  };

  // 第 0 幀立即繪製，確保點擊當下零延遲反饋
  draw(start);
  timerId = window.setTimeout(cleanup, duration + 120);
}

const CHAMBER_IONS = [
  { left: '36%', top: '26%', size: '3px', delay: '0ms' },
  { left: '43%', top: '68%', size: '2.5px', delay: '60ms' },
  { left: '49%', top: '32%', size: '2px', delay: '120ms' },
  { left: '55%', top: '66%', size: '2.5px', delay: '40ms' },
  { left: '41%', top: '48%', size: '2px', delay: '90ms' },
];

/**
 * 原創「電致變色智慧窗光學透鏡」晝夜切換開關（取材自 WO₃ + xLi⁺ + xe⁻ ⇄ LiₓWO₃）：
 * - 純 GPU transform 滑動折射玻璃六角晶格透鏡，對稱 3px 內縮
 * - 搭配局部 280×280px Li⁺ 離子擴散光環畫布，滿幀即時反饋不阻塞
 */
export function ElectrochromicToggle({
  isDark,
  lang,
  onToggle,
}: ElectrochromicToggleProps) {
  const reduceMotion = useReducedMotion();
  const isZh = lang === 'zh';
  const btnRef = useRef<HTMLButtonElement>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      let cx = e.clientX;
      let cy = e.clientY;
      if (cx === 0 && cy === 0 && btnRef.current) {
        const rect = btnRef.current.getBoundingClientRect();
        cx = rect.left + rect.width / 2;
        cy = rect.top + rect.height / 2;
      }
      if (!reduceMotion && mountedRef.current) {
        triggerIonBurst(cx, cy, !isDark);
      }
      onToggle(e);
    },
    [isDark, onToggle, reduceMotion],
  );

  const label = isDark
    ? isZh
      ? '切換為電致變色透明晝讀白版'
      : 'Switch to electrochromic clear light mode'
    : isZh
      ? '切換為電致變色鈷藍夜讀黑版'
      : 'Switch to electrochromic cobalt dark mode';

  const readoutText = isDark
    ? isZh
      ? '夜'
      : 'DARK'
    : isZh
      ? '晝'
      : 'DAY';

  return (
    <button
      ref={btnRef}
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      onClick={handleClick}
      className={`group relative inline-flex h-[34px] w-[78px] shrink-0 cursor-pointer items-center rounded-full border p-[3px] transition-[background-color,border-color,box-shadow] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] after:absolute after:-inset-x-0.5 after:-inset-y-1.5 sm:h-[36px] sm:w-[86px] sm:after:hidden ${
        isDark
          ? 'border-[#3B6A94]/80 bg-gradient-to-br from-[#0A192B] via-[#133252] to-[#1D5182] shadow-[inset_0_2px_6px_rgba(0,0,0,0.68),inset_0_-1px_1px_rgba(127,179,213,0.32),0_1px_2px_rgba(0,0,0,0.45)] hover:border-[#F3DF87]/75'
          : 'border-[#C9C3B4] bg-gradient-to-br from-[#E2DDD0] via-[#EFECE4] to-[#FBF9F4] shadow-[inset_0_2px_5px_rgba(20,23,26,0.14),inset_0_-1px_1px_rgba(255,255,255,0.9),0_1px_2px_rgba(20,23,26,0.06)] hover:border-[#1B4965]/55'
      }`}
    >
      {/* 腔體裁切層（讓外層 button 可透過 after 偽元素擴充行動端 44px 觸控熱區而不裁斷） */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
      >
        {/* 腔體內部微光柵刻線 */}
        <span
          className="absolute inset-0 transition-opacity duration-[360ms]"
          style={{
            backgroundImage: isDark
              ? 'repeating-linear-gradient(90deg, rgba(127,179,213,0.09) 0px, rgba(127,179,213,0.09) 1px, transparent 1px, transparent 9px)'
              : 'repeating-linear-gradient(90deg, rgba(27,73,101,0.06) 0px, rgba(27,73,101,0.06) 1px, transparent 1px, transparent 9px)',
          }}
        />

        {/* 鈷藍著色態下浮現之微金 Li⁺ 離子光點（英文模式改聚於右側空腔避免壓字） */}
        {CHAMBER_IONS.map((ion, idx) => (
          <span
            key={idx}
            className={`absolute rounded-full bg-[#F3DF87] shadow-[0_0_5px_rgba(243,223,135,0.85)] transition-[transform,opacity] duration-[360ms] ${
              isDark ? 'scale-100 opacity-85' : 'scale-50 opacity-0'
            }`}
            style={{
              left: isZh ? ion.left : `${50 + (idx % 3) * 3.5}%`,
              top: ion.top,
              width: ion.size,
              height: ion.size,
              transitionDelay: ion.delay,
            }}
          />
        ))}
      </span>

      {/* 蝕刻狀態字樣 */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 font-mono font-bold tracking-wider transition-colors duration-[280ms] ${
          isZh ? 'text-[11px]' : 'text-[9.5px] sm:text-[10px]'
        } ${
          isDark
            ? 'left-[8px] text-[#E6F1FA]/95 sm:left-[9px]'
            : 'right-[8px] text-[#1E2A33]/90 sm:right-[9px]'
        }`}
      >
        {readoutText}
      </span>

      {/* 純 GPU transform 滑動折射玻璃六角晶格透鏡旋鈕 */}
      <span
        aria-hidden="true"
        className={`absolute left-[3px] top-1/2 z-10 flex h-[26px] w-[26px] -translate-y-1/2 items-center justify-center overflow-hidden rounded-full border will-change-transform sm:h-[28px] sm:w-[28px] ${
          reduceMotion
            ? ''
            : 'transition-[transform,background-color,border-color] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
        } ${
          isDark
            ? 'translate-x-[44px] border-[#86C3EB]/70 bg-gradient-to-br from-[#2B6BA1] via-[#173E63] to-[#0E243B] shadow-[0_2px_7px_rgba(0,0,0,0.6),inset_0_1px_1.5px_rgba(243,223,135,0.55)] sm:translate-x-[50px]'
            : 'translate-x-0 border-white/95 bg-gradient-to-br from-white via-[#F5F2EA] to-[#DDD7C8] shadow-[0_2px_6px_rgba(20,23,26,0.2),inset_0_1px_2px_rgba(255,255,255,0.95)]'
        }`}
      >
        {/* 玻璃透鏡頂部弧面高光 */}
        <span
          className={`pointer-events-none absolute inset-x-[3px] top-[2px] h-[7px] rounded-full transition-opacity duration-[360ms] ${
            isDark
              ? 'bg-gradient-to-b from-white/50 to-transparent opacity-80'
              : 'bg-gradient-to-b from-white to-transparent opacity-95'
          }`}
        />

        {/* 內嵌微縮六角氧化鎢晶格圖騰 */}
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="relative z-10 h-3.5 w-3.5 transition-transform duration-[360ms] group-hover:rotate-12 sm:h-4 sm:w-4"
        >
          <polygon
            points="10,2.6 16.4,6.3 16.4,13.7 10,17.4 3.6,13.7 3.6,6.3"
            stroke={isDark ? '#8ED1F5' : '#1B4965'}
            strokeWidth="1.5"
            strokeLinejoin="round"
            fill={isDark ? 'rgba(127,179,213,0.16)' : 'rgba(200,138,43,0.10)'}
          />
          <circle
            cx="10"
            cy="10"
            r="2.4"
            fill={isDark ? '#F3DF87' : '#C88A2B'}
          />
        </svg>
      </span>
    </button>
  );
}
