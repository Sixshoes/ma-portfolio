'use client';

import React, { memo, useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  THEME_VT_STATE_EVENT,
  THEME_WAVE_EVENT,
  type ThemeWaveDetail,
  useTheme,
} from '@/app/ThemeContext';

type OpticalLatticeBackgroundProps = {
  isMobile?: boolean;
};

type LatticeNode = {
  bx: number;
  by: number;
  phase: number;
};

type LatticeEdge = {
  a: number;
  b: number;
};

type ActiveWave = {
  x: number;
  y: number;
  maxRadius: number;
  startTime: number;
  duration: number;
};

const LIGHT_LATTICE_RGB: readonly [number, number, number] = [27, 73, 101];
const DARK_LATTICE_RGB: readonly [number, number, number] = [127, 162, 199];
const LIGHT_ACCENT_RGB: readonly [number, number, number] = [200, 138, 43];
const DARK_ACCENT_RGB: readonly [number, number, number] = [243, 223, 135];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): string {
  return `${Math.round(lerp(a[0], b[0], t))}, ${Math.round(lerp(a[1], b[1], t))}, ${Math.round(lerp(a[2], b[2], t))}`;
}

/**
 * 首屏專屬互動式六角晶格與穿隧波函數光場畫布（僅於 #top 區運作）。
 * 主題切換時維持畫布不拆建、平滑漸變色溫，並與日夜光波同步激發晶格共振波紋。
 */
function OpticalLatticeBackgroundComponent({ isMobile = false }: OpticalLatticeBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  const reduceMotion = useReducedMotion() === true;
  const themeRef = useRef(theme);
  const snapThemeRef = useRef(false);
  const redrawStaticRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    themeRef.current = theme;
    snapThemeRef.current = true;
    redrawStaticRef.current?.();
  }, [theme, isMobile, reduceMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const staticOnly = isMobile || reduceMotion;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes: LatticeNode[] = [];
    let edges: LatticeEdge[] = [];
    let xs = new Float32Array(0);
    let ys = new Float32Array(0);
    let infl = new Float32Array(0);

    const pointer = { x: -9999, y: -9999, active: false };
    let activeWave: ActiveWave | null = null;
    let darkMix = themeRef.current === 'dark' ? 1 : 0;
    let lastFrameTime = performance.now();
    let isVisible = true;
    let isPageVisible = document.visibilityState === 'visible';
    let isVtPaused = false;
    let rafId = 0;
    const startTime = performance.now();

    const buildHexLattice = (w: number, h: number) => {
      const hexR = staticOnly ? 54 : 52;
      const dx = hexR * 1.5;
      const dy = hexR * Math.sqrt(3);
      const map = new Map<string, number>();
      const builtNodes: LatticeNode[] = [];
      const builtEdges: LatticeEdge[] = [];

      const keyOf = (x: number, y: number) => `${Math.round(x * 2)}:${Math.round(y * 2)}`;
      const addNode = (x: number, y: number) => {
        const k = keyOf(x, y);
        const existing = map.get(k);
        if (existing !== undefined) return existing;
        const idx = builtNodes.length;
        map.set(k, idx);
        builtNodes.push({
          bx: x,
          by: y,
          phase: (x * 0.013 + y * 0.017) % (Math.PI * 2),
        });
        return idx;
      };

      const edgeSet = new Set<string>();
      const addEdge = (a: number, b: number) => {
        const lo = a < b ? a : b;
        const hi = a < b ? b : a;
        const ek = `${lo}-${hi}`;
        if (edgeSet.has(ek)) return;
        edgeSet.add(ek);
        builtEdges.push({ a: lo, b: hi });
      };

      const cols = Math.ceil(w / dx) + 3;
      const rows = Math.ceil(h / dy) + 3;
      for (let col = -1; col < cols; col += 1) {
        for (let row = -1; row < rows; row += 1) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 !== 0 ? dy / 2 : 0);
          let prevIdx = -1;
          let firstIdx = -1;
          for (let k = 0; k < 6; k += 1) {
            const angle = (Math.PI / 3) * k;
            const vx = cx + hexR * Math.cos(angle);
            const vy = cy + hexR * Math.sin(angle);
            const idx = addNode(vx, vy);
            if (k === 0) firstIdx = idx;
            else addEdge(prevIdx, idx);
            prevIdx = idx;
          }
          if (prevIdx >= 0 && firstIdx >= 0) addEdge(prevIdx, firstIdx);
        }
      }

      nodes = builtNodes;
      edges = builtEdges;
      xs = new Float32Array(builtNodes.length);
      ys = new Float32Array(builtNodes.length);
      infl = new Float32Array(builtNodes.length);
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildHexLattice(width, height);
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.1, Math.max(0.001, (now - lastFrameTime) * 0.001));
      lastFrameTime = now;

      const targetMix = themeRef.current === 'dark' ? 1 : 0;
      if (staticOnly || snapThemeRef.current) {
        darkMix = targetMix;
        snapThemeRef.current = false;
      } else {
        darkMix += (targetMix - darkMix) * Math.min(1, dt * 7.5);
        if (Math.abs(targetMix - darkMix) < 0.002) darkMix = targetMix;
      }

      const latticeRgb = lerpRgb(LIGHT_LATTICE_RGB, DARK_LATTICE_RGB, darkMix);
      const accentRgb = lerpRgb(LIGHT_ACCENT_RGB, DARK_ACCENT_RGB, darkMix);
      const baseEdgeAlpha = lerp(0.1, 0.14, darkMix);
      const baseNodeAlpha = lerp(0.17, 0.24, darkMix);
      const waveAlphaA = lerp(0.15, 0.22, darkMix);
      const waveAlphaB = lerp(0.1, 0.14, darkMix);
      const hoverBoostEdge = lerp(0.28, 0.36, darkMix);
      const haloAccentAlpha = lerp(0.1, 0.14, darkMix);
      const haloLatticeAlpha = lerp(0.04, 0.06, darkMix);

      const t = (now - startTime) * 0.001;
      ctx.clearRect(0, 0, width, height);

      // 游標周圍柔和光學場光暈
      if (pointer.active && !staticOnly) {
        const halo = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          6,
          pointer.x,
          pointer.y,
          210,
        );
        halo.addColorStop(0, `rgba(${accentRgb}, ${haloAccentAlpha.toFixed(3)})`);
        halo.addColorStop(0.5, `rgba(${latticeRgb}, ${haloLatticeAlpha.toFixed(3)})`);
        halo.addColorStop(1, `rgba(${latticeRgb}, 0)`);
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, width, height);
      }

      // 計算與日夜光波同步之六角晶格共振波前
      let waveR = -1;
      let waveFade = 0;
      let waveOriginX = 0;
      let waveOriginY = 0;
      if (activeWave && !staticOnly) {
        const rawP = (now - activeWave.startTime) / activeWave.duration;
        if (rawP >= 1) {
          activeWave = null;
        } else {
          const p = Math.max(0, rawP);
          waveR = 14 + activeWave.maxRadius * (1 - Math.pow(1 - p, 1.7));
          waveFade = Math.sin(p * Math.PI);
          waveOriginX = activeWave.x;
          waveOriginY = activeWave.y;
        }
      }

      // 計算節點柔和漂移、滑鼠光場位移與光波共振（重用預先配置緩衝區）
      const influenceR = 190;

      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        let nx = n.bx;
        let ny = n.by;
        if (!staticOnly) {
          nx += Math.sin(t * 0.48 + n.phase) * 2.2;
          ny += Math.cos(t * 0.36 + n.phase * 1.15) * 2.2;
        }
        let k = 0;
        if (pointer.active && !staticOnly) {
          const dxp = nx - pointer.x;
          const dyp = ny - pointer.y;
          const dist = Math.hypot(dxp, dyp);
          if (dist > 0.001 && dist < influenceR) {
            k = 1 - dist / influenceR;
            const eased = k * k;
            const push = eased * 10;
            nx += (dxp / dist) * push;
            ny += (dyp / dist) * push;
          }
        }
        if (waveR >= 0) {
          const dwx = nx - waveOriginX;
          const dwy = ny - waveOriginY;
          const dCenter = Math.hypot(dwx, dwy);
          const distToWave = dCenter - waveR;
          if (Math.abs(distToWave) < 115) {
            const wBoost =
              Math.exp(-(distToWave * distToWave) / (2 * 48 * 48)) * waveFade;
            if (dCenter > 0.001) {
              nx += (dwx / dCenter) * wBoost * 10.0;
              ny += (dwy / dCenter) * wBoost * 10.0;
            }
            if (wBoost > k) k = wBoost;
          }
        }
        xs[i] = nx;
        ys[i] = ny;
        infl[i] = k;
      }

      // 批次繪製六角蜂巢晶格鍵結（由數百次呼叫收斂為 3 條路徑）
      ctx.lineWidth = 0.85;
      let hasLow = false;
      let hasMid = false;
      let hasAcc = false;

      ctx.beginPath();
      for (let i = 0; i < edges.length; i += 1) {
        const e = edges[i];
        const x1 = xs[e.a];
        const y1 = ys[e.a];
        const x2 = xs[e.b];
        const y2 = ys[e.b];
        const k = infl[e.a] > infl[e.b] ? infl[e.a] : infl[e.b];
        if (k > 0.25) continue;
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const xRatio = mx / width;
        const vFade = Math.min(1, Math.max(0.28, 1 - Math.abs(my / height - 0.46) * 1.05));
        const zoneWeight = 0.45 + 0.55 * Math.min(1, Math.max(0, xRatio * 1.05));
        const weight = zoneWeight * vFade;
        if (baseEdgeAlpha * weight < 0.025 || weight >= 0.55) continue;
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        hasLow = true;
      }
      if (hasLow) {
        ctx.strokeStyle = `rgba(${latticeRgb}, ${(baseEdgeAlpha * 0.42).toFixed(3)})`;
        ctx.stroke();
      }

      ctx.beginPath();
      for (let i = 0; i < edges.length; i += 1) {
        const e = edges[i];
        const k = infl[e.a] > infl[e.b] ? infl[e.a] : infl[e.b];
        if (k > 0.25) continue;
        const x1 = xs[e.a];
        const y1 = ys[e.a];
        const x2 = xs[e.b];
        const y2 = ys[e.b];
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const xRatio = mx / width;
        const vFade = Math.min(1, Math.max(0.28, 1 - Math.abs(my / height - 0.46) * 1.05));
        const zoneWeight = 0.45 + 0.55 * Math.min(1, Math.max(0, xRatio * 1.05));
        if (zoneWeight * vFade < 0.55) continue;
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        hasMid = true;
      }
      if (hasMid) {
        ctx.strokeStyle = `rgba(${latticeRgb}, ${(baseEdgeAlpha * 0.85).toFixed(3)})`;
        ctx.stroke();
      }

      ctx.beginPath();
      for (let i = 0; i < edges.length; i += 1) {
        const e = edges[i];
        const k = infl[e.a] > infl[e.b] ? infl[e.a] : infl[e.b];
        if (k <= 0.25) continue;
        ctx.moveTo(xs[e.a], ys[e.a]);
        ctx.lineTo(xs[e.b], ys[e.b]);
        hasAcc = true;
      }
      if (hasAcc) {
        ctx.strokeStyle = `rgba(${accentRgb}, ${Math.min(0.85, baseEdgeAlpha + hoverBoostEdge * 0.65).toFixed(3)})`;
        ctx.stroke();
      }

      // 批次繪製晶格節點（一般微點與高亮金點兩組批次）
      let hasBaseNodes = false;
      let hasAccNodes = false;
      ctx.beginPath();
      for (let i = 0; i < nodes.length; i += 1) {
        const k = infl[i];
        if (k > 0.2) continue;
        const nx = xs[i];
        const ny = ys[i];
        const vFade = Math.min(1, Math.max(0.25, 1 - Math.abs(ny / height - 0.46) * 1.1));
        const alpha = baseNodeAlpha * (0.4 + 0.6 * (nx / width)) * vFade;
        if (alpha < 0.06) continue;
        ctx.moveTo(nx + 1.25, ny);
        ctx.arc(nx, ny, 1.25, 0, Math.PI * 2);
        hasBaseNodes = true;
      }
      if (hasBaseNodes) {
        ctx.fillStyle = `rgba(${latticeRgb}, ${Math.min(0.55, baseNodeAlpha * 0.82).toFixed(3)})`;
        ctx.fill();
      }

      ctx.beginPath();
      for (let i = 0; i < nodes.length; i += 1) {
        const k = infl[i];
        if (k <= 0.2) continue;
        const nx = xs[i];
        const ny = ys[i];
        const r = 1.3 + k * 2.0;
        ctx.moveTo(nx + r, ny);
        ctx.arc(nx, ny, r, 0, Math.PI * 2);
        hasAccNodes = true;
      }
      if (hasAccNodes) {
        ctx.fillStyle = `rgba(${accentRgb}, ${Math.min(0.85, baseNodeAlpha + 0.48).toFixed(3)})`;
        ctx.fill();
      }

      // 兩道緩慢流轉的量子穿隧波函數細曲線 ψ(x)
      const drawWave = (
        yBaseRatio: number,
        amp: number,
        freq: number,
        speed: number,
        phaseShift: number,
        colorRgb: string,
        alpha: number,
        lineWidth: number,
      ) => {
        ctx.save();
        ctx.strokeStyle = `rgba(${colorRgb}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        const yCenter = height * yBaseRatio;
        const step = 12;
        for (let x = 0; x <= width + step; x += step) {
          const env = Math.sin((x / width) * Math.PI);
          const waveY =
            yCenter +
            Math.sin(x * freq + (staticOnly ? phaseShift : t * speed + phaseShift)) *
              amp *
              (0.35 + 0.65 * env) +
            Math.cos(x * freq * 0.45 - (staticOnly ? 0 : t * speed * 0.6)) * (amp * 0.28);
          if (x === 0) ctx.moveTo(x, waveY);
          else ctx.lineTo(x, waveY);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawWave(0.28, 22, 0.0085, 0.55, 0.4, accentRgb, waveAlphaA, 1.15);
      drawWave(0.68, 26, 0.0068, -0.42, 1.9, latticeRgb, waveAlphaB, 1.0);
    };

    let lastDrawTime = 0;

    const tick = (now: number) => {
      if (!isVisible || !isPageVisible || isVtPaused || staticOnly) {
        rafId = 0;
        return;
      }
      const isInteractive =
        pointer.active ||
        activeWave !== null ||
        Math.abs((themeRef.current === 'dark' ? 1 : 0) - darkMix) >= 0.002;
      if (!isInteractive && now - lastDrawTime < 40) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      lastDrawTime = now;
      drawFrame(now);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (staticOnly) {
        drawFrame(performance.now());
        return;
      }
      if (!rafId && isVisible && isPageVisible && !isVtPaused) {
        lastFrameTime = performance.now();
        lastDrawTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    redrawStaticRef.current = () => {
      drawFrame(performance.now());
    };

    resize();
    startLoop();

    const onResize = () => {
      resize();
      if (staticOnly || !rafId) drawFrame(performance.now());
    };

    const onPointerMove = (e: PointerEvent) => {
      if (staticOnly) return;
      const rect = canvas.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (inside) {
        pointer.x = e.clientX - rect.left;
        pointer.y = e.clientY - rect.top;
        pointer.active = true;
      } else {
        pointer.active = false;
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onThemeWave = (e: Event) => {
      if (staticOnly) return;
      const detail = (e as CustomEvent<ThemeWaveDetail>).detail;
      if (!detail) return;
      const rect = canvas.getBoundingClientRect();
      activeWave = {
        x: detail.x - rect.left,
        y: detail.y - rect.top,
        maxRadius: detail.maxRadius,
        startTime: detail.startTime,
        duration: detail.duration,
      };
      if (isVisible && isPageVisible && !rafId) {
        startLoop();
      }
    };

    const onVtState = (e: Event) => {
      const active = Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active);
      isVtPaused = active;
      if (active) stopLoop();
      else startLoop();
    };

    const onVisibilityChange = () => {
      isPageVisible = document.visibilityState === 'visible';
      if (isPageVisible) startLoop();
      else stopLoop();
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = entries.some((entry) => entry.isIntersecting);
              if (isVisible) startLoop();
              else stopLoop();
            },
            { threshold: 0 },
          )
        : null;

    if (observer && canvas.parentElement) {
      observer.observe(canvas.parentElement);
    }

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener(THEME_WAVE_EVENT, onThemeWave);
    window.addEventListener(THEME_VT_STATE_EVENT, onVtState);
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopLoop();
      redrawStaticRef.current = null;
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener(THEME_WAVE_EVENT, onThemeWave);
      window.removeEventListener(THEME_VT_STATE_EVENT, onVtState);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isMobile, reduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
}

export const OpticalLatticeBackground = memo(OpticalLatticeBackgroundComponent);
