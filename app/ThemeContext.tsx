'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

type RippleOrigin = {
  clientX: number;
  clientY: number;
};

type ThemeContextValue = {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: (origin?: RippleOrigin) => void;
};

const STORAGE_KEY = 'ma-theme';

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
});

let activeWaveEl: HTMLDivElement | null = null;
let activeWaveAnim: Animation | null = null;
let activeWaveTimer: number | null = null;
let activeThemeTimer: number | null = null;
let activeRafId = 0;

function cleanupActiveWave() {
  if (activeRafId) {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = 0;
  }
  if (activeWaveTimer !== null) {
    window.clearTimeout(activeWaveTimer);
    activeWaveTimer = null;
  }
  if (activeWaveAnim) {
    activeWaveAnim.cancel();
    activeWaveAnim = null;
  }
  if (activeWaveEl) {
    activeWaveEl.remove();
    activeWaveEl = null;
  }
}

/**
 * 零截圖 GPU 電致變色光波轉場：
 * 移除會造成整頁 3D 畫布與毛玻璃快照卡頓的 startViewTransition，
 * 改以純合成層 radial veil 擴散波搭配局部 CSS 背景過渡，快速連點也能維持滿幀流暢。
 */
export function toggleThemeWithRipple(
  origin: RippleOrigin | undefined,
  nextTheme: ThemeMode,
  applyTheme: (t: ThemeMode) => void,
) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    applyTheme(nextTheme);
    return;
  }

  cleanupActiveWave();
  if (activeThemeTimer !== null) {
    window.clearTimeout(activeThemeTimer);
    activeThemeTimer = null;
  }

  const prefersReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduce) {
    document.documentElement.dataset.theme = nextTheme;
    applyTheme(nextTheme);
    return;
  }

  const x = origin?.clientX ?? window.innerWidth - 64;
  const y = origin?.clientY ?? 32;
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  const size = Math.ceil(maxRadius * 2);

  // 純 GPU 合成層徑向電致變色光波（位於粒子層下方 z-99990，絕不遮擋按鈕光環）
  const veil = document.createElement('div');
  const toDark = nextTheme === 'dark';
  veil.setAttribute('aria-hidden', 'true');
  veil.style.cssText = [
    'position:fixed',
    `left:${x - maxRadius}px`,
    `top:${y - maxRadius}px`,
    `width:${size}px`,
    `height:${size}px`,
    'border-radius:50%',
    'pointer-events:none',
    'z-index:99990',
    'will-change:transform,opacity',
    `background:${
      toDark
        ? 'radial-gradient(circle, rgba(15,48,82,0.52) 0%, rgba(15,48,82,0.28) 52%, rgba(15,48,82,0) 72%)'
        : 'radial-gradient(circle, rgba(250,247,238,0.6) 0%, rgba(250,247,238,0.3) 52%, rgba(250,247,238,0) 72%)'
    }`,
  ].join(';');
  document.body.appendChild(veil);
  activeWaveEl = veil;

  const anim = veil.animate(
    [
      { transform: 'scale(0.02)', opacity: 0.48 },
      { transform: 'scale(1)', opacity: 0 },
    ],
    {
      duration: 440,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    },
  );
  activeWaveAnim = anim;

  const removeVeil = () => {
    if (activeWaveEl === veil) {
      cleanupActiveWave();
    } else {
      veil.remove();
    }
  };
  anim.onfinish = removeVeil;
  activeWaveTimer = window.setTimeout(removeVeil, 520);

  // 於下一幀立即切換主題與短時 CSS 背景過渡，杜絕主執行緒快照凍結
  document.documentElement.dataset.themeTransitioning = 'true';
  activeRafId = window.requestAnimationFrame(() => {
    activeRafId = 0;
    document.documentElement.dataset.theme = nextTheme;
    applyTheme(nextTheme);
  });

  activeThemeTimer = window.setTimeout(() => {
    delete document.documentElement.dataset.themeTransitioning;
    activeThemeTimer = null;
  }, 340);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light');

  useEffect(() => {
    const domTheme = document.documentElement.dataset.theme;
    if (domTheme === 'dark' || domTheme === 'light') {
      setThemeState(domTheme);
      return;
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const initial: ThemeMode = saved === 'dark' ? 'dark' : 'light';
      document.documentElement.dataset.theme = initial;
      setThemeState(initial);
    } catch {
      document.documentElement.dataset.theme = 'light';
    }
  }, []);

  const persistTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = next;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore private browsing storage restrictions */
    }
  }, []);

  const toggleTheme = useCallback(
    (origin?: RippleOrigin) => {
      const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      toggleThemeWithRipple(origin, next, persistTheme);
    },
    [theme, persistTheme],
  );

  const value = useMemo(
    () => ({ theme, setTheme: persistTheme, toggleTheme }),
    [theme, persistTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
