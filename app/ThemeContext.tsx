'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';

type ViewTransitionLike = {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
};

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

export type ThemeMode = 'light' | 'dark';

export const THEME_WAVE_EVENT = 'ma-theme-wave';
export const THEME_VT_STATE_EVENT = 'ma-theme-vt-state';

export type ThemeWaveDetail = {
  x: number;
  y: number;
  toDark: boolean;
  maxRadius: number;
  duration: number;
  startTime: number;
};

type RippleOrigin = {
  clientX: number;
  clientY: number;
};

type ThemeContextValue = {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: (origin?: RippleOrigin) => void;
};

type WaveMote = {
  angle: number;
  speed: number;
  swirl: number;
  drift: number;
  radius: number;
  tail: number;
  color: string;
};

type HexCenter = {
  cx: number;
  cy: number;
  dist: number;
  seed: number;
};

type CelestialStar = {
  sx: number;
  sy: number;
  dist: number;
  size: number;
  phase: number;
  tint: string;
  bornAt: number | null;
};

const STORAGE_KEY = 'ma-theme';
const WAVE_DURATION_MS = 1350;
const WAVE_EASING = 'cubic-bezier(0.33, 0.08, 0.22, 1)';
const MIN_TOGGLE_INTERVAL_MS = 380;
const HEX_RADIUS = 50;
const HEX_UNIT_X = Array.from({ length: 6 }, (_, k) => Math.cos((Math.PI / 3) * k) * HEX_RADIUS);
const HEX_UNIT_Y = Array.from({ length: 6 }, (_, k) => Math.sin((Math.PI / 3) * k) * HEX_RADIUS);

const DARK_MOTE_COLORS = ['#F3DF87', '#6ED3F7', '#FFF5D1', '#9ED4F8'] as const;
const LIGHT_MOTE_COLORS = ['#FFFDF4', '#F3DF87', '#E6B24C', '#7FB3D5'] as const;
const NIGHT_STAR_TINTS = ['#FFF6D6', '#9ED4F8', '#F3DF87'] as const;
const DAY_BOKEH_TINTS = ['#FFF8DF', '#F3DF87', '#FFE8A3'] as const;

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
});

let activeToken = 0;
let lastToggleTimestamp = 0;
let pendingTheme: ThemeMode | null = null;
let activeCanvas: HTMLCanvasElement | null = null;
let activeRafId = 0;
let activeFlipTimer: number | null = null;
let activeTransitionEndTimer: number | null = null;
let activeViewTransition: ViewTransitionLike | null = null;
let activeClipAnimation: Animation | null = null;
let vtActive = false;

function dispatchVtState(active: boolean) {
  if (vtActive === active) return;
  vtActive = active;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_VT_STATE_EVENT, { detail: { active } }));
  }
}
let nightGlowSprite: HTMLCanvasElement | null = null;
let dayGlowSprite: HTMLCanvasElement | null = null;
let eclipseFlareSprite: HTMLCanvasElement | null = null;
let sunbeamFanSprite: HTMLCanvasElement | null = null;

function getGlowSprite(kind: 'night' | 'day'): HTMLCanvasElement {
  const existing = kind === 'night' ? nightGlowSprite : dayGlowSprite;
  if (existing) return existing;

  const size = 64;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const sCtx = sprite.getContext('2d');
  if (sCtx) {
    const half = size / 2;
    const g = sCtx.createRadialGradient(half, half, 0, half, half, half);
    if (kind === 'night') {
      g.addColorStop(0, 'rgba(255, 250, 224, 1)');
      g.addColorStop(0.24, 'rgba(243, 223, 135, 0.78)');
      g.addColorStop(0.55, 'rgba(110, 211, 247, 0.24)');
      g.addColorStop(1, 'rgba(110, 211, 247, 0)');
    } else {
      g.addColorStop(0, 'rgba(255, 253, 242, 1)');
      g.addColorStop(0.32, 'rgba(255, 236, 168, 0.76)');
      g.addColorStop(0.66, 'rgba(243, 200, 92, 0.24)');
      g.addColorStop(1, 'rgba(243, 200, 92, 0)');
    }
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, size, size);
  }
  if (kind === 'night') nightGlowSprite = sprite;
  else dayGlowSprite = sprite;
  return sprite;
}

function paintTaperedSpike(
  sCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  halfLen: number,
  thickness: number,
  colorRgb: string,
  alpha: number,
) {
  sCtx.save();
  sCtx.translate(cx, cy);
  sCtx.rotate(angle);
  const grad = sCtx.createLinearGradient(-halfLen, 0, halfLen, 0);
  grad.addColorStop(0, `rgba(${colorRgb}, 0)`);
  grad.addColorStop(0.5, `rgba(${colorRgb}, ${alpha.toFixed(3)})`);
  grad.addColorStop(1, `rgba(${colorRgb}, 0)`);
  sCtx.fillStyle = grad;
  sCtx.beginPath();
  sCtx.moveTo(-halfLen, 0);
  sCtx.lineTo(0, -thickness * 0.5);
  sCtx.lineTo(halfLen, 0);
  sCtx.lineTo(0, thickness * 0.5);
  sCtx.closePath();
  sCtx.fill();
  sCtx.restore();
}

/** 預先快取日蝕四向變形鏡頭繞射芒刺離屏貼圖，避免每幀重建 LinearGradient */
function getEclipseFlareSprite(): HTMLCanvasElement {
  if (eclipseFlareSprite) return eclipseFlareSprite;
  const w = 560;
  const h = 320;
  const cx = w / 2;
  const cy = h / 2;
  const sprite = document.createElement('canvas');
  sprite.width = w;
  sprite.height = h;
  const sCtx = sprite.getContext('2d');
  if (sCtx) {
    paintTaperedSpike(sCtx, cx, cy, 0, 276, 2.6, '255, 245, 209', 0.9);
    paintTaperedSpike(sCtx, cx, cy, Math.PI / 2, 152, 2.1, '255, 245, 209', 0.8);
    paintTaperedSpike(sCtx, cx, cy, Math.PI / 4, 112, 1.5, '127, 200, 248', 0.72);
    paintTaperedSpike(sCtx, cx, cy, -Math.PI / 4, 112, 1.5, '127, 200, 248', 0.72);
  }
  eclipseFlareSprite = sprite;
  return sprite;
}

/** 預先快取十二道漸寬晨光光束扇與水平耀斑離屏貼圖，單次 drawImage 取代 14 次漸層配置 */
function getSunbeamFanSprite(): HTMLCanvasElement {
  if (sunbeamFanSprite) return sunbeamFanSprite;
  const size = 512;
  const half = size / 2;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const sCtx = sprite.getContext('2d');
  if (sCtx) {
    for (let i = 0; i < 12; i += 1) {
      const beamAngle = (i / 12) * Math.PI * 2;
      const beamLen = i % 2 === 0 ? 252 : 168;
      const halfSpread = i % 2 === 0 ? 0.068 : 0.048;
      const endX = half + Math.cos(beamAngle) * beamLen;
      const endY = half + Math.sin(beamAngle) * beamLen;
      const beamGrad = sCtx.createLinearGradient(half, half, endX, endY);
      beamGrad.addColorStop(0, 'rgba(255, 246, 205, 0.3)');
      beamGrad.addColorStop(0.45, 'rgba(243, 223, 135, 0.11)');
      beamGrad.addColorStop(1, 'rgba(243, 223, 135, 0)');
      sCtx.fillStyle = beamGrad;
      sCtx.beginPath();
      sCtx.moveTo(half, half);
      sCtx.lineTo(
        half + Math.cos(beamAngle - halfSpread) * beamLen,
        half + Math.sin(beamAngle - halfSpread) * beamLen,
      );
      sCtx.lineTo(
        half + Math.cos(beamAngle + halfSpread) * beamLen,
        half + Math.sin(beamAngle + halfSpread) * beamLen,
      );
      sCtx.closePath();
      sCtx.fill();
    }
    paintTaperedSpike(sCtx, half, half, 0, 248, 2.4, '255, 250, 224', 0.92);
    paintTaperedSpike(sCtx, half, half, 0, 148, 6.2, '243, 223, 135', 0.38);
  }
  sunbeamFanSprite = sprite;
  return sprite;
}

function disposeCanvas(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
  canvas.remove();
}

function cleanupActiveTransition() {
  if (activeRafId) {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = 0;
  }
  if (activeFlipTimer !== null) {
    window.clearTimeout(activeFlipTimer);
    activeFlipTimer = null;
  }
  if (activeTransitionEndTimer !== null) {
    window.clearTimeout(activeTransitionEndTimer);
    activeTransitionEndTimer = null;
  }
  if (activeClipAnimation) {
    activeClipAnimation.cancel();
    activeClipAnimation = null;
  }
  if (activeViewTransition) {
    try {
      activeViewTransition.skipTransition();
    } catch {
      /* ignore aborted view transition */
    }
    activeViewTransition = null;
  }
  if (activeCanvas) {
    disposeCanvas(activeCanvas);
    activeCanvas = null;
  }
  pendingTheme = null;
  delete document.documentElement.dataset.themeTransitioning;
  delete document.documentElement.dataset.vtSnapshotting;
  dispatchVtState(false);
}

function resolveOrigin(origin?: RippleOrigin): { x: number; y: number } {
  if (
    origin &&
    Number.isFinite(origin.clientX) &&
    Number.isFinite(origin.clientY) &&
    (origin.clientX !== 0 || origin.clientY !== 0)
  ) {
    return { x: origin.clientX, y: origin.clientY };
  }
  const btn = document.querySelector<HTMLElement>('[data-theme-toggle="true"]');
  if (btn) {
    const rect = btn.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }
  return { x: window.innerWidth - 88, y: 34 };
}

function dispatchWaveEvent(x: number, y: number, toDark: boolean, maxRadius: number, startTime: number) {
  window.dispatchEvent(
    new CustomEvent<ThemeWaveDetail>(THEME_WAVE_EVENT, {
      detail: {
        x,
        y,
        toDark,
        maxRadius,
        duration: WAVE_DURATION_MS,
        startTime,
      },
    }),
  );
}

function buildHexCenters(vw: number, vh: number, originX: number, originY: number): HexCenter[] {
  const dx = HEX_RADIUS * 1.5;
  const dy = HEX_RADIUS * Math.sqrt(3);
  const cols = Math.ceil(vw / dx) + 2;
  const rows = Math.ceil(vh / dy) + 2;
  const centers: HexCenter[] = [];

  for (let col = -1; col < cols; col += 1) {
    const cx = col * dx;
    if (cx < -HEX_RADIUS || cx > vw + HEX_RADIUS) continue;
    const yOffset = col % 2 !== 0 ? dy / 2 : 0;
    for (let row = -1; row < rows; row += 1) {
      const cy = row * dy + yOffset;
      if (cy < -HEX_RADIUS || cy > vh + HEX_RADIUS) continue;
      const raw = Math.sin(cx * 12.9898 + cy * 78.233) * 43758.5453;
      centers.push({
        cx,
        cy,
        dist: Math.hypot(cx - originX, cy - originY),
        seed: raw - Math.floor(raw),
      });
    }
  }
  return centers;
}

function buildWaveMotes(vw: number, vh: number, originX: number, originY: number, toDark: boolean): WaveMote[] {
  const palette = toDark ? DARK_MOTE_COLORS : LIGHT_MOTE_COLORS;
  const aimAngle = Math.atan2(vh * 0.5 - originY, vw * 0.45 - originX);
  const motes: WaveMote[] = [];

  for (let i = 0; i < 14; i += 1) {
    const spread = ((i / 13) - 0.5) * 2.0 + (Math.random() - 0.5) * 0.14;
    motes.push({
      angle: aimAngle + spread,
      speed: 0.88 + Math.random() * 0.2,
      swirl: (i % 2 === 0 ? 1 : -1) * (0.08 + Math.random() * 0.08),
      drift: 0.65 + Math.random() * 0.7,
      radius: 1.4 + Math.random() * 1.6,
      tail: 14 + Math.random() * 12,
      color: palette[i % palette.length],
    });
  }

  for (let i = 0; i < 12; i += 1) {
    motes.push({
      angle: (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.24,
      speed: 0.88 + Math.random() * 0.2,
      swirl: (i % 2 === 0 ? -1 : 1) * (0.07 + Math.random() * 0.09),
      drift: 0.5 + Math.random() * 0.8,
      radius: 1.4 + Math.random() * 1.4,
      tail: 14 + Math.random() * 11,
      color: palette[(i + 1) % palette.length],
    });
  }

  return motes;
}

function buildCelestialStars(vw: number, vh: number, originX: number, originY: number, toDark: boolean): CelestialStar[] {
  const tints = toDark ? NIGHT_STAR_TINTS : DAY_BOKEH_TINTS;
  const margin = 36;
  const stars: CelestialStar[] = [];
  for (let i = 0; i < 26; i += 1) {
    const sx = margin + Math.random() * Math.max(80, vw - margin * 2);
    const sy = margin + Math.random() * Math.max(80, vh - margin * 2);
    stars.push({
      sx,
      sy,
      dist: Math.hypot(sx - originX, sy - originY),
      size: toDark ? 5.5 + Math.random() * 7.5 : 4.5 + Math.random() * 7.5,
      phase: Math.random() * Math.PI * 2,
      tint: tints[i % tints.length],
      bornAt: null,
    });
  }
  return stars;
}

function appendHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.moveTo(cx + HEX_UNIT_X[0], cy + HEX_UNIT_Y[0]);
  for (let k = 1; k < 6; k += 1) {
    ctx.lineTo(cx + HEX_UNIT_X[k], cy + HEX_UNIT_Y[k]);
  }
  ctx.closePath();
}

/** 繪製六角晶體內部兩個相鄰三角折射亮面，呈現寶石切割般的定向晶體反光 */
function appendHexFacet(ctx: CanvasRenderingContext2D, cx: number, cy: number, startIdx: number) {
  const i0 = startIdx % 6;
  const i1 = (startIdx + 1) % 6;
  const i2 = (startIdx + 2) % 6;
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + HEX_UNIT_X[i0], cy + HEX_UNIT_Y[i0]);
  ctx.lineTo(cx + HEX_UNIT_X[i1], cy + HEX_UNIT_Y[i1]);
  ctx.lineTo(cx + HEX_UNIT_X[i2], cy + HEX_UNIT_Y[i2]);
  ctx.closePath();
}

function appendFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
) {
  for (let k = 0; k < 8; k += 1) {
    const r = k % 2 === 0 ? outerR : innerR;
    const a = (k * Math.PI) / 4;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function runElectrochromicCanvas(
  origin: RippleOrigin | undefined,
  nextTheme: ThemeMode,
  applyTheme: (t: ThemeMode) => void,
  token: number,
) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { x, y } = resolveOrigin(origin);
  const toDark = nextTheme === 'dark';
  const maxRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) * 1.1;

  // 瞬態光幕採用 DPR=1，降低像素填滿負擔並透過 view-transition-name 鎖定在最上層
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.themeWaveCanvas = 'true';
  canvas.width = Math.max(1, vw);
  canvas.height = Math.max(1, vh);
  canvas.style.cssText = [
    'position:fixed',
    'inset:0',
    'width:100vw',
    'height:100vh',
    'pointer-events:none',
    'z-index:99995',
    'view-transition-name:theme-crystal-wave',
  ].join(';');

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    disposeCanvas(canvas);
    pendingTheme = null;
    document.documentElement.dataset.theme = nextTheme;
    applyTheme(nextTheme);
    return;
  }
  ctx.lineCap = 'round';

  const hexCenters = buildHexCenters(vw, vh, x, y);
  const motes = buildWaveMotes(vw, vh, x, y, toDark);
  const stars = buildCelestialStars(vw, vh, x, y, toDark);
  const glowSprite = getGlowSprite(toDark ? 'night' : 'day');
  const flareSprite = toDark ? getEclipseFlareSprite() : getSunbeamFanSprite();

  // 預先準備批次佇列避免每幀配置陣列物件
  const stdHexes: HexCenter[] = [];
  const peakHexes: HexCenter[] = [];
  const fillHexes: HexCenter[] = [];
  const facetHexes: HexCenter[] = [];
  const vertexStars: Array<{ vx: number; vy: number; r: number }> = [];

  const startCrystalLoop = (clipAnim: Animation | null, loopStartTime: number) => {
    const drawFrame = (now: number) => {
      if (token !== activeToken || activeCanvas !== canvas) return;

      const p = Math.max(0, Math.min(1, (now - loopStartTime) / WAVE_DURATION_MS));
      if (p >= 1) {
        activeRafId = 0;
        if (!activeViewTransition) {
          disposeCanvas(canvas);
          activeCanvas = null;
        }
        return;
      }

      const computed = clipAnim?.effect?.getComputedTiming();
      const eased =
        computed && typeof computed.progress === 'number'
          ? Math.max(0, Math.min(1, computed.progress))
          : 1 - Math.pow(1 - p, 1.7);
      const rFront = maxRadius * eased;

      const fadeIn = p < 0.12 ? p / 0.12 : 1;
      const fadeOut = p > 0.72 ? (1 - p) / 0.28 : 1;
      const smoothIn = fadeIn * fadeIn * (3 - 2 * fadeIn);
      const smoothOut = fadeOut * fadeOut * (3 - 2 * fadeOut);
      const waveEnv = smoothIn * smoothOut;

      ctx.clearRect(0, 0, vw, vh);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      // 圖層 1：緊貼新舊主題圓弧交界線的薄透光環（內側已直接呈現新主題，外側保留原主題，零渾濁覆蓋）
      const innerR = Math.max(0, rFront - 128);
      const outerR = Math.max(innerR + 12, rFront + 38);
      const grad = ctx.createRadialGradient(x, y, innerR, x, y, outerR);
      if (toDark) {
        grad.addColorStop(0, 'rgba(18, 52, 78, 0)');
        grad.addColorStop(0.45, `rgba(18, 52, 78, ${(0.24 * waveEnv).toFixed(3)})`);
        grad.addColorStop(0.72, `rgba(74, 158, 212, ${(0.34 * waveEnv).toFixed(3)})`);
        grad.addColorStop(0.86, `rgba(243, 223, 135, ${(0.42 * waveEnv).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(243, 223, 135, 0)');
      } else {
        grad.addColorStop(0, 'rgba(232, 184, 75, 0)');
        grad.addColorStop(0.45, `rgba(232, 184, 75, ${(0.18 * waveEnv).toFixed(3)})`);
        grad.addColorStop(0.74, `rgba(245, 224, 152, ${(0.30 * waveEnv).toFixed(3)})`);
        grad.addColorStop(0.86, `rgba(255, 250, 232, ${(0.40 * waveEnv).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 250, 232, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, outerR, 0, Math.PI * 2, false);
      if (innerR > 4) {
        ctx.arc(x, y, innerR, 0, Math.PI * 2, true);
      }
      ctx.fill();

      // 圖層 2：批次繪製六角晶格切面填充、定向三角折射亮面、雙組描邊與頂點星芒
      stdHexes.length = 0;
      peakHexes.length = 0;
      fillHexes.length = 0;
      facetHexes.length = 0;
      vertexStars.length = 0;

      for (let i = 0; i < hexCenters.length; i += 1) {
        const h = hexCenters[i];
        const delta = h.dist - rFront;
        if (delta > 48 || delta < -138) continue;
        const normDist = delta >= 0 ? delta / 48 : -delta / 138;
        const g = Math.pow(1 - normDist, 1.4) * waveEnv;
        if (g < 0.04) continue;
        if (h.seed > 0.3) fillHexes.push(h);
        if (g > 0.34) peakHexes.push(h);
        else stdHexes.push(h);
        if (g > 0.38 && h.seed > 0.42) facetHexes.push(h);
        if (g > 0.44 && h.seed > 0.56) {
          const vIdx = Math.floor(h.seed * 6) % 6;
          vertexStars.push({
            vx: h.cx + HEX_UNIT_X[vIdx],
            vy: h.cy + HEX_UNIT_Y[vIdx],
            r: 4.0 + g * 2.4,
          });
        }
      }

      if (fillHexes.length > 0) {
        ctx.fillStyle = toDark
          ? `rgba(32, 92, 130, ${(0.24 * waveEnv).toFixed(3)})`
          : `rgba(226, 174, 68, ${(0.16 * waveEnv).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < fillHexes.length; i += 1) appendHexPath(ctx, fillHexes[i].cx, fillHexes[i].cy);
        ctx.fill();
      }

      if (facetHexes.length > 0) {
        ctx.fillStyle = toDark
          ? `rgba(156, 222, 255, ${(0.28 * waveEnv).toFixed(3)})`
          : `rgba(255, 250, 226, ${(0.38 * waveEnv).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < facetHexes.length; i += 1) {
          const h = facetHexes[i];
          appendHexFacet(ctx, h.cx, h.cy, Math.floor(h.seed * 6));
        }
        ctx.fill();
      }

      ctx.lineWidth = 1.0;
      if (stdHexes.length > 0) {
        ctx.strokeStyle = toDark
          ? `rgba(138, 208, 246, ${(0.36 * waveEnv).toFixed(3)})`
          : `rgba(200, 140, 38, ${(0.30 * waveEnv).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < stdHexes.length; i += 1) appendHexPath(ctx, stdHexes[i].cx, stdHexes[i].cy);
        ctx.stroke();
      }
      if (peakHexes.length > 0) {
        ctx.lineWidth = 1.15;
        ctx.strokeStyle = toDark
          ? `rgba(243, 223, 135, ${(0.68 * waveEnv).toFixed(3)})`
          : `rgba(255, 246, 210, ${(0.70 * waveEnv).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < peakHexes.length; i += 1) appendHexPath(ctx, peakHexes[i].cx, peakHexes[i].cy);
        ctx.stroke();
      }
      if (vertexStars.length > 0) {
        ctx.fillStyle = toDark
          ? `rgba(255, 245, 209, ${(0.76 * waveEnv).toFixed(3)})`
          : `rgba(255, 253, 240, ${(0.82 * waveEnv).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < vertexStars.length; i += 1) {
          appendFourPointStar(ctx, vertexStars[i].vx, vertexStars[i].vy, vertexStars[i].r, 1.0);
        }
        ctx.fill();
      }

      // 圖層 3：精準貼齊 clip-path 圓弧邊界的三波段光學色散稜鏡弧
      ctx.globalCompositeOperation = toDark ? 'lighter' : 'source-over';
      if (rFront > 1) {
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = toDark
          ? `rgba(243, 223, 135, ${(0.78 * waveEnv).toFixed(3)})`
          : `rgba(255, 249, 232, ${(0.74 * waveEnv).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, rFront, 0, Math.PI * 2);
        ctx.stroke();
      }

      const rMid = rFront - 11;
      if (rMid > 2) {
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = toDark
          ? `rgba(110, 211, 247, ${(0.62 * waveEnv).toFixed(3)})`
          : `rgba(243, 223, 135, ${(0.66 * waveEnv).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, rMid, 0, Math.PI * 2);
        ctx.stroke();
      }

      const rTrail = rFront - 24;
      if (rTrail > 2) {
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = toDark
          ? `rgba(60, 127, 175, ${(0.52 * waveEnv).toFixed(3)})`
          : `rgba(127, 179, 213, ${(0.48 * waveEnv).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, rTrail, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 圖層 4：起點天體專屬演出（柔光低眩光，襯托晶體反光波前）
      if (p < 0.62) {
        if (toDark) {
          const originPhase = Math.min(1, p / 0.6);
          const originEnv = Math.pow(Math.sin(originPhase * Math.PI), 1.35);
          const discR = 16 + p * 26;
          const coronaSize = 95 + p * 120;

          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.54 * originEnv;
          ctx.drawImage(glowSprite, x - coronaSize / 2, y - coronaSize / 2, coronaSize, coronaSize);
          ctx.globalAlpha = 0.58 * originEnv;
          ctx.drawImage(flareSprite, x - 280, y - 160, 560, 320);

          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
          ctx.fillStyle = `rgba(8, 12, 18, ${(0.92 * originEnv).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, discR, 0, Math.PI * 2);
          ctx.fill();

          ctx.lineWidth = 2.4;
          ctx.strokeStyle = `rgba(255, 244, 198, ${(0.72 * originEnv).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, discR + 2, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const originPhase = Math.min(1, p / 0.62);
          const originEnv = Math.pow(Math.sin(originPhase * Math.PI), 1.35);
          const rot = p * 0.28;
          const fanScale = 1 + p * 0.72;
          const fanHalf = 256 * fanScale;

          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.54 * originEnv;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.drawImage(flareSprite, -fanHalf, -fanHalf, fanHalf * 2, fanHalf * 2);
          ctx.restore();

          const sunSize = 120 + p * 140;
          ctx.globalAlpha = 0.50 * originEnv;
          ctx.drawImage(glowSprite, x - sunSize / 2, y - sunSize / 2, sunSize, sunSize);
          ctx.globalAlpha = 1;
        }
      }

      // 圖層 5：磁力螺旋／上升暖光微粒拖尾與 26 顆波前喚醒星芒
      ctx.globalCompositeOperation = toDark ? 'lighter' : 'source-over';
      const moteFade = waveEnv * 0.9;
      for (let i = 0; i < motes.length; i += 1) {
        const m = motes[i];
        const rTip = rFront * m.speed;
        const rTail = Math.max(0, rTip - m.tail);
        const tipAngle = toDark ? m.angle + m.swirl * p : m.angle;
        const tailAngle = toDark ? m.angle + m.swirl * Math.max(0, p - 0.06) : m.angle;
        const liftY = toDark ? 0 : -p * 42 * m.drift;

        const tx = x + Math.cos(tipAngle) * rTip;
        const ty = y + Math.sin(tipAngle) * rTip + liftY;
        if (tx < -30 || tx > vw + 30 || ty < -30 || ty > vh + 30) continue;

        const bx = x + Math.cos(tailAngle) * rTail;
        const by = y + Math.sin(tailAngle) * rTail + liftY * 0.72;

        ctx.strokeStyle = m.color;
        ctx.globalAlpha = moteFade * 0.6;
        ctx.lineWidth = Math.max(1, m.radius * 0.72);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        if (m.radius > 2.0) {
          const s = m.radius * 7.5;
          ctx.globalAlpha = moteFade * 0.65;
          ctx.drawImage(glowSprite, tx - s / 2, ty - s / 2, s, s);
        }

        ctx.fillStyle = m.color;
        ctx.globalAlpha = moteFade;
        ctx.beginPath();
        ctx.arc(tx, ty, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        if (s.bornAt === null) {
          if (s.dist < rFront - 18) s.bornAt = now;
          else continue;
        }
        const localP = (now - s.bornAt) / 640;
        if (localP >= 1) continue;
        const twinkle = Math.sin(localP * Math.PI) * (0.86 + 0.14 * Math.sin(localP * Math.PI * 1.5 + s.phase));
        if (twinkle < 0.04) continue;

        const py = toDark ? s.sy : s.sy - localP * 18;
        if (toDark) {
          const gSize = s.size * 3.1;
          ctx.globalAlpha = twinkle * 0.58;
          ctx.drawImage(glowSprite, s.sx - gSize / 2, py - gSize / 2, gSize, gSize);
          ctx.globalAlpha = twinkle * 0.92;
          ctx.fillStyle = s.tint;
          const r = s.size * (0.65 + 0.45 * Math.sin(localP * Math.PI));
          ctx.beginPath();
          appendFourPointStar(ctx, s.sx, py, r, r * 0.22);
          ctx.fill();
        } else {
          const bSize = s.size * 3.4 * (0.75 + 0.35 * localP);
          ctx.globalAlpha = twinkle * 0.68;
          ctx.drawImage(glowSprite, s.sx - bSize / 2, py - bSize / 2, bSize, bSize);
          ctx.globalAlpha = twinkle * 0.84;
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(s.sx, py, s.size * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      activeRafId = window.requestAnimationFrame(drawFrame);
    };

    activeRafId = window.requestAnimationFrame(drawFrame);
  };

  const doc = document as DocumentWithViewTransition;
  if (typeof doc.startViewTransition === 'function') {
    dispatchVtState(true);
    const vt = doc.startViewTransition(() => {
      document.documentElement.dataset.vtSnapshotting = 'true';
      document.documentElement.dataset.theme = nextTheme;
      flushSync(() => {
        applyTheme(nextTheme);
      });
      pendingTheme = null;
      document.body.appendChild(canvas);
      activeCanvas = canvas;
    });
    activeViewTransition = vt;

    vt.ready
      .then(() => {
        if (token !== activeToken) return;
        delete document.documentElement.dataset.vtSnapshotting;
        const clipAnim = document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: WAVE_DURATION_MS,
            easing: WAVE_EASING,
            pseudoElement: '::view-transition-new(root)',
            fill: 'forwards',
          },
        );
        activeClipAnimation = clipAnim;
        startCrystalLoop(clipAnim, performance.now());
      })
      .catch(() => {
        if (token !== activeToken) return;
        delete document.documentElement.dataset.vtSnapshotting;
        dispatchVtState(false);
        startCrystalLoop(null, performance.now());
      });

    vt.finished.finally(() => {
      if (token !== activeToken) return;
      delete document.documentElement.dataset.vtSnapshotting;
      if (activeClipAnimation) {
        activeClipAnimation.cancel();
        activeClipAnimation = null;
      }
      if (activeRafId) {
        window.cancelAnimationFrame(activeRafId);
        activeRafId = 0;
      }
      activeViewTransition = null;
      disposeCanvas(activeCanvas);
      activeCanvas = null;
      dispatchVtState(false);
    });
    return;
  }

  // 不支援 View Transition API 之瀏覽器：先於第 1 幀前同步切換主題色，避免轉場途中卡頓
  document.documentElement.dataset.theme = nextTheme;
  flushSync(() => {
    applyTheme(nextTheme);
  });
  pendingTheme = null;
  document.body.appendChild(canvas);
  activeCanvas = canvas;
  const fallbackStart = performance.now();
  dispatchWaveEvent(x, y, toDark, maxRadius, fallbackStart);
  startCrystalLoop(null, fallbackStart);
}

/**
 * 零凍結全視口 GPU 量子日蝕與晨光稜鏡轉場：
 * 日轉夜演繹日蝕鑽戒、天文芒刺、三波段色散鋒面、六角晶格點亮與量子星雨；
 * 夜轉日演繹十二道旋轉晨光柱、水平耀斑、香檳金稜鏡與浮升暖光微粒。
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

  const now = performance.now();
  if (now - lastToggleTimestamp < MIN_TOGGLE_INTERVAL_MS) {
    return;
  }
  lastToggleTimestamp = now;

  activeToken += 1;
  const token = activeToken;
  cleanupActiveTransition();
  pendingTheme = nextTheme;

  const prefersReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduce) {
    pendingTheme = null;
    document.documentElement.dataset.themeTransitioning = 'true';
    document.documentElement.dataset.theme = nextTheme;
    applyTheme(nextTheme);
    activeTransitionEndTimer = window.setTimeout(() => {
      if (token !== activeToken) return;
      delete document.documentElement.dataset.themeTransitioning;
      activeTransitionEndTimer = null;
    }, 220);
    return;
  }

  runElectrochromicCanvas(origin, nextTheme, applyTheme, token);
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
      const domTheme: ThemeMode =
        typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
          ? 'dark'
          : typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
            ? 'light'
            : theme;
      const baseTheme: ThemeMode = pendingTheme ?? domTheme;
      const next: ThemeMode = baseTheme === 'dark' ? 'light' : 'dark';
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
