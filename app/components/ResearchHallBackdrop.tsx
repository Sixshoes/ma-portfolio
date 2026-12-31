'use client';

import React, { memo, useEffect, useRef, useState } from 'react';
import { useTheme } from '@/app/ThemeContext';

type ResearchHallBackdropProps = {
  domainIndex: number;
  backdropRef?: React.RefObject<HTMLDivElement | null>;
  reduceMotion: boolean;
};

type DomainPalette = {
  lightBase: string;
  darkBase: string;
  glowA: string;
  glowB: string;
  glowPosA: string;
  glowPosB: string;
  stroke: string;
  accent: string;
  surfacePattern?: string;
  svgOpacityClass: string;
};

const HONEYCOMB_TILE_URL =
  'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2756%27 height=%2796%27 viewBox=%270 0 56 96%27%3E%3Cpath d=%27M28 0 L56 16 L56 48 L28 64 L0 48 L0 16 Z M28 64 L28 96%27 fill=%27none%27 stroke=%27%2386DEC9%27 stroke-opacity=%270.11%27 stroke-width=%270.9%27/%3E%3C/svg%3E")';

const DOMAIN_PALETTES: readonly DomainPalette[] = [
  // 0 · 一維奈米材料 — 礦物青藍 Mineral Teal-Cyan × 垂直磊晶溝槽
  {
    lightBase: 'linear-gradient(135deg, #0D2D37 0%, #15424D 52%, #11343A 100%)',
    darkBase: 'linear-gradient(135deg, #081E25 0%, #0E2C34 52%, #0A2227 100%)',
    glowA: 'rgba(110, 198, 224, 0.25)',
    glowB: 'rgba(243, 223, 135, 0.12)',
    glowPosA: '82% 38%',
    glowPosB: '90% 82%',
    stroke: '#8CCFE8',
    accent: '#F3DF87',
    surfacePattern:
      'repeating-linear-gradient(90deg, rgba(127, 179, 213, 0.06) 0 1px, transparent 1px 36px)',
    svgOpacityClass: 'opacity-[0.25]',
  },
  // 1 · 二維鐵磁材料 — 自旋翡翠玉 Spintronic Emerald-Jade × 蜂巢晶格＋居禮溫度熱擾動極光
  {
    lightBase: 'linear-gradient(135deg, #0B3126 0%, #144A3B 52%, #0D352C 100%)',
    darkBase: 'linear-gradient(135deg, #072019 0%, #0D3127 52%, #09241D 100%)',
    glowA: 'rgba(94, 214, 184, 0.24)',
    glowB: 'rgba(232, 141, 132, 0.12)',
    glowPosA: '80% 42%',
    glowPosB: '94% 12%',
    stroke: '#86DEC9',
    accent: '#F3DF87',
    svgOpacityClass: 'opacity-[0.25]',
  },
  // 2 · 電致變色 — 褪色霧化藍灰基底＋偏壓連動普魯士智慧窗鈷藍疊層＋斜向玻璃折射百葉紋
  {
    lightBase: 'linear-gradient(135deg, #1E3E57 0%, #274F6B 52%, #1D3B52 100%)',
    darkBase: 'linear-gradient(135deg, #13283A 0%, #1A364B 52%, #122636 100%)',
    glowA: 'rgba(130, 188, 232, 0.26)',
    glowB: 'rgba(243, 223, 135, 0.14)',
    glowPosA: '81% 40%',
    glowPosB: '78% 15%',
    stroke: '#96CCF2',
    accent: '#F3DF87',
    surfacePattern:
      'repeating-linear-gradient(-32deg, rgba(214, 234, 250, 0.055) 0 1px, transparent 1px 42px)',
    svgOpacityClass: 'opacity-[0.26]',
  },
  // 3 · 超級電容器 — 燻石榴古銅 Smoked Garnet-Copper × 水平等電位場線＋雙極性極光
  {
    lightBase: 'linear-gradient(135deg, #2D1B1E 0%, #3F2423 52%, #261C20 100%)',
    darkBase: 'linear-gradient(135deg, #1D1113 0%, #2A1818 52%, #181215 100%)',
    glowA: 'rgba(224, 152, 68, 0.24)',
    glowB: 'rgba(232, 132, 118, 0.13)',
    glowPosA: '82% 38%',
    glowPosB: '90% 80%',
    stroke: '#F0BA82',
    accent: '#F3DF87',
    surfacePattern:
      'repeating-linear-gradient(0deg, rgba(232, 178, 122, 0.06) 0 1px, transparent 1px 28px)',
    svgOpacityClass: 'opacity-[0.25]',
  },
  // 4 · 量子電腦 — 宇宙子夜靛紫 Cosmic Midnight Indigo-Violet（駐波圓環改由右側 SVG 向量繪製以降低像素重繪負擔）
  {
    lightBase: 'linear-gradient(135deg, #141936 0%, #1F264D 52%, #151E3B 100%)',
    darkBase: 'linear-gradient(135deg, #0B0E22 0%, #131834 52%, #0C1226 100%)',
    glowA: 'rgba(154, 140, 232, 0.26)',
    glowB: 'rgba(243, 223, 135, 0.13)',
    glowPosA: '82% 38%',
    glowPosB: '88% 18%',
    stroke: '#B4C4EA',
    accent: '#F3DF87',
    svgOpacityClass: 'opacity-[0.24]',
  },
];

function renderChamberBlueprintSvg(idx: number, className: string) {
  switch (idx) {
    case 0:
      return (
        <svg key={0} viewBox="0 0 640 520" fill="none" className={className}>
          <g stroke={DOMAIN_PALETTES[0].stroke} strokeWidth="1.0">
            <circle cx="520" cy="430" r="140" strokeDasharray="3 6" />
            <circle cx="520" cy="430" r="210" strokeDasharray="5 7" opacity="0.82" />
            <circle cx="520" cy="430" r="285" strokeOpacity="0.64" />
            <polygon points="480,108 518,86 556,108 556,152 518,174 480,152" />
            <polygon points="556,152 594,130 632,152 632,196 594,218 556,196" opacity="0.86" />
            <polygon points="404,152 442,130 480,152 480,196 442,218 404,196" opacity="0.7" />
            <path
              d="M466 430 V248 L484 234 L502 248 V430"
              stroke={DOMAIN_PALETTES[0].accent}
              strokeWidth="1.15"
            />
            <path d="M484 234 V430" strokeOpacity="0.6" strokeDasharray="2 5" />
            <path d="M518 430 V206 L540 190 L562 206 V430" strokeWidth="1.15" />
            <path d="M518 206 L540 218 L562 206" strokeOpacity="0.74" />
            <path d="M578 430 V268 L594 256 L610 268 V430" opacity="0.82" />
            <line x1="360" y1="430" x2="635" y2="430" strokeWidth="0.9" />
          </g>
          <g
            fill={DOMAIN_PALETTES[0].accent}
            opacity="0.9"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10.5"
          >
            <text x="466" y="224">[001]</text>
            <text x="372" y="346">2d sinθ = nλ</text>
          </g>
        </svg>
      );
    case 1:
      return (
        <svg key={1} viewBox="0 0 640 520" fill="none" className={className}>
          <g stroke={DOMAIN_PALETTES[1].stroke} strokeWidth="1.0">
            <polygon points="340,295 450,250 580,275 628,332 518,376 388,350" strokeOpacity="0.76" />
            <polygon points="340,220 450,175 580,200 628,257 518,301 388,275" strokeOpacity="0.92" />
            <line x1="450" y1="175" x2="450" y2="250" strokeDasharray="3 5" opacity="0.68" />
            <line x1="518" y1="301" x2="518" y2="376" strokeDasharray="3 5" opacity="0.68" />
            <line x1="580" y1="200" x2="580" y2="275" strokeDasharray="3 5" opacity="0.68" />
            <path
              d="M412 246 C365 130 615 110 568 242"
              stroke={DOMAIN_PALETTES[1].accent}
              strokeOpacity="0.82"
              strokeDasharray="4 6"
            />
            <path d="M376 268 C318 90 645 62 608 262" strokeOpacity="0.6" />
            <path d="M430 330 C395 425 575 435 552 330" strokeOpacity="0.6" strokeDasharray="3 5" />
            <path d="M432 232 V186 M426 194 L432 186 L438 194" stroke={DOMAIN_PALETTES[1].accent} strokeWidth="1.2" />
            <path d="M492 222 V176 M486 184 L492 176 L498 184" stroke={DOMAIN_PALETTES[1].accent} strokeWidth="1.2" />
            <path d="M552 236 V190 M546 198 L552 190 L558 198" stroke={DOMAIN_PALETTES[1].accent} strokeWidth="1.2" />
            <path d="M472 308 V262 M466 270 L472 262 L478 270" strokeWidth="1.1" />
            <path d="M532 320 V274 M526 282 L532 274 L538 282" strokeWidth="1.1" />
          </g>
          <g
            fill={DOMAIN_PALETTES[1].accent}
            opacity="0.9"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10.5"
          >
            <text x="530" y="138">T &lt; Tc · J⊥</text>
            <text x="415" y="394">CrI₃ · ↑↑</text>
          </g>
        </svg>
      );
    case 2:
      return (
        <svg key={2} viewBox="0 0 640 520" fill="none" className={className}>
          <g stroke={DOMAIN_PALETTES[2].stroke} strokeWidth="1.0">
            <circle cx="515" cy="185" r="96" strokeDasharray="3 6" />
            <circle cx="515" cy="185" r="64" stroke={DOMAIN_PALETTES[2].accent} strokeOpacity="0.72" />
            <polygon
              points="515,105 572,185 515,265 458,185"
              stroke={DOMAIN_PALETTES[2].accent}
              strokeWidth="1.15"
            />
            <line x1="458" y1="185" x2="572" y2="185" strokeDasharray="2 4" />
            <line x1="515" y1="105" x2="515" y2="265" strokeDasharray="2 4" />
            <polygon points="442,145 480,185 442,225 404,185" strokeOpacity="0.68" />
            <line x1="350" y1="432" x2="622" y2="432" strokeOpacity="0.9" />
            <line x1="350" y1="305" x2="350" y2="432" strokeOpacity="0.9" />
            <path
              d="M350 326 C410 322 465 330 520 338 C565 344 595 352 622 362"
              stroke={DOMAIN_PALETTES[2].accent}
              strokeWidth="1.25"
            />
            <path
              d="M350 334 C400 350 445 398 505 416 C552 426 590 426 622 424"
              stroke={DOMAIN_PALETTES[2].stroke}
              strokeWidth="1.15"
              strokeDasharray="4 4"
            />
          </g>
          <g
            fill={DOMAIN_PALETTES[2].accent}
            opacity="0.92"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10.5"
          >
            <text x="358" y="314">T(λ)</text>
            <text x="546" y="330">WO₃</text>
            <text x="540" y="410">LiₓWO₃</text>
          </g>
        </svg>
      );
    case 3:
      return (
        <svg key={3} viewBox="0 0 640 520" fill="none" className={className}>
          <g stroke={DOMAIN_PALETTES[3].stroke} strokeWidth="1.0">
            <line x1="356" y1="245" x2="616" y2="245" strokeOpacity="0.62" strokeDasharray="3 5" />
            <line x1="396" y1="120" x2="396" y2="330" strokeOpacity="0.62" strokeDasharray="3 5" />
            <path
              d="M388 228 C392 162 418 148 492 146 C556 144 590 158 594 186 C598 220 594 252 586 276 C572 308 525 314 456 312 C406 310 386 286 388 228 Z"
              stroke={DOMAIN_PALETTES[3].accent}
              strokeWidth="1.2"
            />
            <path
              d="M406 230 C410 178 430 166 492 165 C544 164 572 174 576 198 C580 228 574 258 564 274 C550 292 512 296 458 295 C420 294 404 274 406 230 Z"
              strokeOpacity="0.64"
              strokeDasharray="4 5"
            />
            <line x1="420" y1="364" x2="420" y2="462" stroke={DOMAIN_PALETTES[3].accent} strokeWidth="1.4" />
            <line x1="584" y1="364" x2="584" y2="462" stroke="#8ED1C6" strokeWidth="1.4" />
            <line x1="428" y1="378" x2="576" y2="378" strokeDasharray="3 5" />
            <line x1="428" y1="402" x2="576" y2="402" strokeDasharray="3 5" />
            <line x1="428" y1="426" x2="576" y2="426" strokeDasharray="3 5" />
            <line x1="428" y1="450" x2="576" y2="450" strokeDasharray="3 5" />
          </g>
          <g
            fill={DOMAIN_PALETTES[3].accent}
            opacity="0.92"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10.5"
          >
            <text x="404" y="136">I (mA)</text>
            <text x="582" y="262">V</text>
            <text x="406" y="374">+</text>
            <text x="592" y="374">−</text>
            <text x="478" y="476">EDL · C = εA/d</text>
          </g>
        </svg>
      );
    default:
      return (
        <svg key={4} viewBox="0 0 640 520" fill="none" className={className}>
          <g stroke={DOMAIN_PALETTES[4].stroke} strokeWidth="1.0">
            {/* 同心駐波等高環（取代高成本全幅 repeating-radial-gradient） */}
            <circle cx="508" cy="196" r="162" strokeOpacity="0.22" />
            <circle cx="508" cy="196" r="208" strokeOpacity="0.22" />
            <circle cx="508" cy="196" r="254" strokeOpacity="0.22" />
            <circle cx="508" cy="196" r="300" strokeOpacity="0.22" />
            <circle
              cx="508"
              cy="196"
              r="118"
              stroke={DOMAIN_PALETTES[4].accent}
              strokeDasharray="4 6"
              strokeOpacity="0.86"
            />
            <ellipse cx="508" cy="196" rx="118" ry="40" />
            <ellipse cx="508" cy="196" rx="52" ry="118" strokeOpacity="0.74" />
            <line x1="508" y1="54" x2="508" y2="338" stroke={DOMAIN_PALETTES[4].accent} strokeOpacity="0.8" />
            <line x1="368" y1="196" x2="638" y2="196" strokeOpacity="0.76" />
            <line x1="508" y1="196" x2="572" y2="112" stroke={DOMAIN_PALETTES[4].accent} strokeWidth="1.2" />
            <path d="M350 440 H456 V362 H524 V440 H630" strokeOpacity="0.82" />
            <path
              d="M350 408 Q368 378 386 408 T422 408 T456 402 C474 416 498 424 524 426 Q542 414 560 426 T596 426 T630 426"
              stroke={DOMAIN_PALETTES[4].accent}
              strokeWidth="1.2"
            />
          </g>
          <g
            fill={DOMAIN_PALETTES[4].accent}
            opacity="0.92"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10.5"
          >
            <text x="515" y="64">|0⟩</text>
            <text x="515" y="336">|1⟩</text>
            <text x="483" y="354">V₀</text>
            <text x="358" y="378">ψ(x)</text>
          </g>
        </svg>
      );
  }
}

function ResearchHallBackdropComponent({
  domainIndex,
  backdropRef,
  reduceMotion,
}: ResearchHallBackdropProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const safeIdx = Math.max(0, Math.min(DOMAIN_PALETTES.length - 1, domainIndex));

  const prevIdxRef = useRef(safeIdx);
  const [outgoingIdx, setOutgoingIdx] = useState<number | null>(null);

  useEffect(() => {
    if (reduceMotion) {
      prevIdxRef.current = safeIdx;
      setOutgoingIdx(null);
      return;
    }
    const prev = prevIdxRef.current;
    if (prev !== safeIdx) {
      setOutgoingIdx(prev);
      prevIdxRef.current = safeIdx;
      const timer = window.setTimeout(() => {
        setOutgoingIdx(null);
      }, 680);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [safeIdx, reduceMotion]);

  const renderChamberLayer = (idx: number, isIncoming: boolean) => {
    const pal = DOMAIN_PALETTES[idx];
    const layers = [
      `radial-gradient(ellipse 54% 58% at ${pal.glowPosA}, ${pal.glowA}, transparent 72%)`,
      `radial-gradient(ellipse 38% 38% at ${pal.glowPosB}, ${pal.glowB}, transparent 72%)`,
    ];
    if (pal.surfacePattern) {
      layers.push(pal.surfacePattern);
    }
    layers.push(isDark ? pal.darkBase : pal.lightBase);

    const fadeClass = isIncoming && outgoingIdx !== null && !reduceMotion
      ? 'animate-chamber-fade-in'
      : '';

    return (
      <div
        key={isIncoming ? `in-${idx}` : `out-${idx}`}
        className={`absolute inset-0 ${isIncoming ? 'z-[1]' : 'z-0'} ${fadeClass}`}
        style={{ backgroundImage: layers.join(', ') }}
      >
        {/* 1 · 二維鐵磁材料：單張內嵌蜂巢磁磚＋隨居禮溫度切換之珊瑚緋紅磁振子熱擾動極光 */}
        {idx === 1 ? (
          <>
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: HONEYCOMB_TILE_URL,
                backgroundSize: '56px 96px',
                backgroundRepeat: 'repeat',
              }}
            />
            <div
              className="absolute inset-0 transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                opacity: 'var(--hall-ferro-thermal, 0)',
                backgroundImage: [
                  'radial-gradient(ellipse 62% 60% at 78% 32%, rgba(232, 108, 96, 0.36), transparent 72%)',
                  'radial-gradient(ellipse 50% 55% at 18% 82%, rgba(212, 82, 74, 0.28), transparent 70%)',
                  'linear-gradient(135deg, rgba(64, 18, 22, 0.56) 0%, rgba(92, 28, 30, 0.42) 52%, rgba(42, 18, 22, 0.5) 100%)',
                ].join(', '),
              }}
            />
          </>
        ) : null}

        {/* 2 · 電致變色：隨外加偏壓滑桿即時著色之普魯士鈷藍智慧窗疊層（純 GPU opacity 合成） */}
        {idx === 2 ? (
          <div
            className="absolute inset-0"
            style={{
              opacity: 'var(--hall-ec-bias, 0.68)',
              willChange: 'opacity',
              backgroundImage: [
                'radial-gradient(ellipse 58% 60% at 80% 42%, rgba(54, 122, 214, 0.32), transparent 72%)',
                'repeating-linear-gradient(-32deg, rgba(160, 205, 255, 0.06) 0 1px, transparent 1px 42px)',
                isDark
                  ? 'linear-gradient(135deg, #061228 0%, #0B2044 52%, #081832 100%)'
                  : 'linear-gradient(135deg, #0A1D3D 0%, #113061 52%, #0D2448 100%)',
              ].join(', '),
            }}
          />
        ) : null}

        {/* 3 · 超級電容器：隨充放電切換之雙側正負極性光暈（左上暖銅陽極／右側冷青陰極） */}
        {idx === 3 ? (
          <div
            className="absolute inset-0 transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              opacity: 'var(--hall-cap-charge, 1)',
              backgroundImage: [
                'radial-gradient(ellipse 46% 62% at 6% 24%, rgba(232, 166, 72, 0.28), transparent 70%)',
                'radial-gradient(ellipse 46% 64% at 96% 62%, rgba(92, 198, 214, 0.24), transparent 70%)',
              ].join(', '),
            }}
          />
        ) : null}
      </div>
    );
  };

  const activeSvgClass = `absolute inset-0 h-full w-full ${DOMAIN_PALETTES[safeIdx].svgOpacityClass}`;

  return (
    <div
      ref={backdropRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ contain: 'layout paint style' }}
    >
      {/* 僅掛載當前與暫態淡出展廳，靜止時 DOM 與 GPU 合成層收斂至單層 */}
      {outgoingIdx !== null && outgoingIdx !== safeIdx
        ? renderChamberLayer(outgoingIdx, false)
        : null}
      {renderChamberLayer(safeIdx, true)}

      {/* 中性深色左側保護暈影，確保 3D 展台與標題始終保持最高視覺主位與文字對比 */}
      <div
        className="absolute inset-0 z-[2]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(6, 10, 14, 0.26) 0%, rgba(6, 10, 14, 0.08) 54%, transparent 100%)',
        }}
      />

      {/* 右側單一細線建築物理藍圖剪影（左側漸隱遮罩防止與 3D 建模搶戲；淡入動畫置於外層避免覆寫 SVG 透明度） */}
      <div
        className="absolute inset-y-0 right-0 z-[3] w-full max-w-[740px]"
        style={{
          maskImage:
            'linear-gradient(to left, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.74) 46%, rgba(0,0,0,0.16) 80%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage:
            'linear-gradient(to left, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.74) 46%, rgba(0,0,0,0.16) 80%, rgba(0,0,0,0) 100%)',
        }}
      >
        <div
          key={`svg-wrap-${safeIdx}`}
          className={`relative h-full w-full ${reduceMotion ? '' : 'animate-chamber-svg-in'}`}
          style={{
            maskImage:
              'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
          }}
        >
          {renderChamberBlueprintSvg(safeIdx, activeSvgClass)}
        </div>
      </div>
    </div>
  );
}

export const ResearchHallBackdrop = memo(ResearchHallBackdropComponent);
