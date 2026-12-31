'use client';

import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useInView, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { useTheme } from '@/app/ThemeContext';

type MagneticWrapperProps = {
  children: React.ReactNode;
  className?: string;
  strength?: number;
};

/** 輕微磁吸跟隨按鈕容器（僅針對精準滑鼠指標啟用，外框不動以防邊緣抖動） */
function MagneticWrapperComponent({
  children,
  className = '',
  strength = 5,
}: MagneticWrapperProps) {
  const reduceMotion = useReducedMotion() === true;
  const [finePointer, setFinePointer] = useState(false);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 20, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 260, damping: 20, mass: 0.4 });

  useEffect(() => {
    setFinePointer(window.matchMedia('(pointer: fine)').matches);
  }, []);

  const enabled = finePointer && !reduceMotion;

  const handleMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      rawX.set(nx * strength);
      rawY.set(ny * strength);
    },
    [enabled, rawX, rawY, strength],
  );

  const handleLeave = useCallback(() => {
    rawX.set(0);
    rawY.set(0);
  }, [rawX, rawY]);

  return (
    <div
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`inline-flex ${className}`.trim()}
    >
      <motion.div style={enabled ? { x, y } : undefined} className="inline-flex">
        {children}
      </motion.div>
    </div>
  );
}

export const MagneticWrapper = memo(MagneticWrapperComponent);

type SpecularTiltCardProps = {
  children: React.ReactNode;
  className?: string;
};

/** 燙金典藏證書微 3D 傾斜與斜角紙面反光流光容器 */
function SpecularTiltCardComponent({ children, className = '' }: SpecularTiltCardProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const reduceMotion = useReducedMotion() === true;
  const [finePointer, setFinePointer] = useState(false);
  const sheenRef = useRef<HTMLDivElement>(null);

  const rawRotX = useMotionValue(0);
  const rawRotY = useMotionValue(0);
  const rotateX = useSpring(rawRotX, { stiffness: 190, damping: 24, mass: 0.5 });
  const rotateY = useSpring(rawRotY, { stiffness: 190, damping: 24, mass: 0.5 });

  useEffect(() => {
    setFinePointer(window.matchMedia('(pointer: fine)').matches);
  }, []);

  const enabled = finePointer && !reduceMotion;

  const handleMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      rawRotY.set((px - 0.5) * 6.4);
      rawRotX.set((0.5 - py) * 6.4);
      if (sheenRef.current) {
        sheenRef.current.style.setProperty('--sx', `${Math.round(px * 100)}%`);
        sheenRef.current.style.setProperty('--sy', `${Math.round(py * 100)}%`);
        sheenRef.current.style.opacity = '1';
      }
    },
    [enabled, rawRotX, rawRotY],
  );

  const handleLeave = useCallback(() => {
    rawRotX.set(0);
    rawRotY.set(0);
    if (sheenRef.current) {
      sheenRef.current.style.opacity = '0';
    }
  }, [rawRotX, rawRotY]);

  return (
    <div
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`group/tilt h-full [perspective:1100px] ${className}`.trim()}
    >
      <motion.div
        style={enabled ? { rotateX, rotateY, transformStyle: 'preserve-3d' } : undefined}
        className="relative h-full will-change-transform"
      >
        {children}
        {enabled ? (
          <div
            ref={sheenRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 rounded-2xl opacity-0 transition-opacity duration-300"
            style={{
              background: isDark
                ? 'radial-gradient(420px circle at var(--sx, 50%) var(--sy, 50%), rgba(243,223,135,0.14), transparent 65%)'
                : 'radial-gradient(420px circle at var(--sx, 50%) var(--sy, 50%), rgba(200,138,43,0.11), transparent 65%)',
            }}
          />
        ) : null}
      </motion.div>
    </div>
  );
}

export const SpecularTiltCard = memo(SpecularTiltCardComponent);

type ColophonSealProps = {
  className?: string;
  tone?: 'auto' | 'light';
};

/** 頁尾聯絡區極簡圓形學術印記章（緩慢自轉，懸停與離開視口皆自動暫停，尊重減少動態偏好） */
function ColophonSealComponent({ className = '', tone = 'auto' }: ColophonSealProps) {
  const isLight = tone === 'light';
  const sealRef = useRef<HTMLDivElement>(null);
  const isSealInView = useInView(sealRef, { amount: 0 });
  return (
    <div
      ref={sealRef}
      aria-hidden="true"
      className={`inline-flex h-[108px] w-[108px] shrink-0 select-none items-center justify-center ${className}`.trim()}
    >
      <svg
        viewBox="0 0 120 120"
        className={`h-full w-full ${isLight ? 'text-[#9BC1DC]' : 'text-[var(--app-accent)]'}`}
      >
        <defs>
          <path
            id="colophon-seal-ring"
            d="M 60,60 m -44,0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
          />
        </defs>

        <g
          className="animate-slow-orbit origin-[60px_60px] hover:[animation-play-state:paused]"
          style={isSealInView ? undefined : { animationPlayState: 'paused' }}
        >
          <circle
            cx="60"
            cy="60"
            r="53"
            fill="none"
            stroke="currentColor"
            strokeOpacity={isLight ? 0.34 : 0.22}
            strokeWidth="0.9"
          />
          <text
            fill="currentColor"
            fillOpacity={isLight ? 0.82 : 0.72}
            className="font-mono text-[6.7px] tracking-[0.2em]"
          >
            <textPath href="#colophon-seal-ring" startOffset="0%">
              FO GUANG UNIV · NDHU PHYSICS · Y. R. MA ·
            </textPath>
          </text>
        </g>

        {/* 中央結晶菱形與光軸準星 */}
        <circle
          cx="60"
          cy="60"
          r="26"
          fill="none"
          stroke="currentColor"
          strokeOpacity={isLight ? 0.34 : 0.26}
          strokeWidth="0.9"
          strokeDasharray="2.5 3.5"
        />
        <line x1="60" y1="39" x2="60" y2="81" stroke="currentColor" strokeOpacity={isLight ? 0.4 : 0.32} strokeWidth="0.8" />
        <line x1="39" y1="60" x2="81" y2="60" stroke="currentColor" strokeOpacity={isLight ? 0.4 : 0.32} strokeWidth="0.8" />
        <polygon
          points="60,48 72,60 60,72 48,60"
          fill="none"
          stroke={isLight ? '#F3DF87' : '#C88A2B'}
          strokeOpacity={isLight ? 0.92 : 0.85}
          strokeWidth="1.25"
        />
        <circle cx="60" cy="60" r="2.2" fill={isLight ? '#F3DF87' : '#C88A2B'} />
      </svg>
    </div>
  );
}

export const ColophonSeal = memo(ColophonSealComponent);
