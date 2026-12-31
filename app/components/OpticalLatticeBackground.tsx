'use client';

import React, { memo, useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { useTheme } from '@/app/ThemeContext';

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

/**
 * 首屏專屬互動式六角晶格與穿隧波函數光場畫布（僅於 #top 區運作）。
 * 滑鼠移過時晶格節點如光束掃過般產生柔和位移與微亮，捲離視口或切到背景分頁立即暫停算圖。
 */
function OpticalLatticeBackgroundComponent({ isMobile = false }: OpticalLatticeBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  const reduceMotion = useReducedMotion() === true;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = theme === 'dark';
    const staticOnly = isMobile || reduceMotion;

    const latticeRgb = isDark ? '127, 162, 199' : '27, 73, 101';
    const accentRgb = isDark ? '243, 223, 135' : '200, 138, 43';
    const baseEdgeAlpha = isDark ? 0.14 : 0.1;
    const baseNodeAlpha = isDark ? 0.24 : 0.17;
    const waveAlphaA = isDark ? 0.22 : 0.15;
    const waveAlphaB = isDark ? 0.14 : 0.1;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes: LatticeNode[] = [];
    let edges: LatticeEdge[] = [];

    const pointer = { x: -9999, y: -9999, active: false };
    let isVisible = true;
    let isPageVisible = document.visibilityState === 'visible';
    let rafId = 0;
    const startTime = performance.now();

    const buildHexLattice = (w: number, h: number) => {
      const hexR = staticOnly ? 52 : 44;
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
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildHexLattice(width, height);
    };

    const drawFrame = (now: number) => {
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
        halo.addColorStop(0, `rgba(${accentRgb}, ${isDark ? 0.14 : 0.1})`);
        halo.addColorStop(0.5, `rgba(${latticeRgb}, ${isDark ? 0.06 : 0.04})`);
        halo.addColorStop(1, `rgba(${latticeRgb}, 0)`);
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, width, height);
      }

      // 計算節點柔和漂移與滑鼠光場位移
      const xs = new Float32Array(nodes.length);
      const ys = new Float32Array(nodes.length);
      const infl = new Float32Array(nodes.length);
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
        xs[i] = nx;
        ys[i] = ny;
        infl[i] = k;
      }

      // 繪製六角蜂巢晶格鍵結（邊緣漸淡，避免搶走文字可讀性）
      ctx.lineWidth = 0.85;
      for (let i = 0; i < edges.length; i += 1) {
        const e = edges[i];
        const x1 = xs[e.a];
        const y1 = ys[e.a];
        const x2 = xs[e.b];
        const y2 = ys[e.b];
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const k = Math.max(infl[e.a], infl[e.b]);

        // 垂直與左上文字區域溫柔壓低亮度，讓右半與整體邊緣清亮有層次
        const xRatio = mx / width;
        const vFade = Math.min(1, Math.max(0.28, 1 - Math.abs(my / height - 0.46) * 1.05));
        const zoneWeight = 0.45 + 0.55 * Math.min(1, Math.max(0, xRatio * 1.05));
        const alpha = (baseEdgeAlpha * zoneWeight * vFade) + k * (isDark ? 0.36 : 0.28);
        if (alpha < 0.025) continue;

        ctx.strokeStyle = k > 0.25 ? `rgba(${accentRgb}, ${alpha.toFixed(3)})` : `rgba(${latticeRgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // 繪製晶格節點（接近滑鼠亮成琥珀／粉筆金微點）
      for (let i = 0; i < nodes.length; i += 1) {
        const nx = xs[i];
        const ny = ys[i];
        const k = infl[i];
        const xRatio = nx / width;
        const vFade = Math.min(1, Math.max(0.25, 1 - Math.abs(ny / height - 0.46) * 1.1));
        const alpha = baseNodeAlpha * (0.4 + 0.6 * xRatio) * vFade + k * 0.52;
        if (alpha < 0.06) continue;

        const r = 1.2 + k * 2.1;
        ctx.fillStyle = k > 0.2 ? `rgba(${accentRgb}, ${Math.min(0.82, alpha).toFixed(3)})` : `rgba(${latticeRgb}, ${Math.min(0.55, alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(nx, ny, r, 0, Math.PI * 2);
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
        ctx.strokeStyle = `rgba(${colorRgb}, ${alpha})`;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        const yCenter = height * yBaseRatio;
        const step = 12;
        for (let x = 0; x <= width + step; x += step) {
          const env = Math.sin((x / width) * Math.PI);
          const waveY =
            yCenter +
            Math.sin((x * freq) + (staticOnly ? phaseShift : t * speed + phaseShift)) *
              amp *
              (0.35 + 0.65 * env) +
            Math.cos((x * freq * 0.45) - (staticOnly ? 0 : t * speed * 0.6)) * (amp * 0.28);
          if (x === 0) ctx.moveTo(x, waveY);
          else ctx.lineTo(x, waveY);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawWave(0.28, 22, 0.0085, 0.55, 0.4, accentRgb, waveAlphaA, 1.15);
      drawWave(0.68, 26, 0.0068, -0.42, 1.9, latticeRgb, waveAlphaB, 1.0);
    };

    const tick = (now: number) => {
      if (!isVisible || !isPageVisible || staticOnly) {
        rafId = 0;
        return;
      }
      drawFrame(now);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (staticOnly) {
        drawFrame(startTime);
        return;
      }
      if (!rafId && isVisible && isPageVisible) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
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
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopLoop();
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isMobile, reduceMotion, theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
}

export const OpticalLatticeBackground = memo(OpticalLatticeBackgroundComponent);
