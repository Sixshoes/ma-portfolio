'use client';

import React, { memo } from 'react';
import { motion, type MotionValue } from 'motion/react';
import { useTheme } from '@/app/ThemeContext';

type ResearchHallBackdropProps = {
  domainIndex: number;
  scrollParallaxY: MotionValue<number>;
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
};

const DOMAIN_PALETTES: readonly DomainPalette[] = [
  // 0 · 一維奈米材料 — 深礦物青灰 × 淡鋼藍與暖金微光
  {
    lightBase: 'linear-gradient(135deg, #122929 0%, #16302E 52%, #1B3531 100%)',
    darkBase: 'linear-gradient(135deg, #0D1B1C 0%, #102020 52%, #132523 100%)',
    glowA: 'rgba(127, 179, 213, 0.19)',
    glowB: 'rgba(243, 223, 135, 0.08)',
    glowPosA: '82% 40%',
    glowPosB: '90% 82%',
    stroke: '#8CC4E3',
  },
  // 1 · 二維鐵磁材料 — 深松林玉綠 × 翡翠青與淡珊瑚微光
  {
    lightBase: 'linear-gradient(135deg, #112A25 0%, #16312B 52%, #1B3730 100%)',
    darkBase: 'linear-gradient(135deg, #0C1C19 0%, #10211D 52%, #132622 100%)',
    glowA: 'rgba(142, 209, 198, 0.19)',
    glowB: 'rgba(232, 141, 132, 0.1)',
    glowPosA: '80% 44%',
    glowPosB: '94% 12%',
    stroke: '#8ED1C6',
  },
  // 2 · 電致變色 — 深普魯士靛藍綠 × 鈷藍與粉筆金微光
  {
    lightBase: 'linear-gradient(135deg, #112332 0%, #152B34 52%, #193135 100%)',
    darkBase: 'linear-gradient(135deg, #0B1722 0%, #0E1C25 52%, #112227 100%)',
    glowA: 'rgba(79, 148, 196, 0.2)',
    glowB: 'rgba(243, 223, 135, 0.12)',
    glowPosA: '81% 42%',
    glowPosB: '78% 16%',
    stroke: '#F3DF87',
  },
  // 3 · 超級電容器 — 深燻銅石板綠 × 琥珀銅與暖珊瑚微光
  {
    lightBase: 'linear-gradient(135deg, #211D1F 0%, #1E2524 52%, #1B2D28 100%)',
    darkBase: 'linear-gradient(135deg, #161315 0%, #141918 52%, #121F1C 100%)',
    glowA: 'rgba(212, 154, 58, 0.18)',
    glowB: 'rgba(232, 141, 132, 0.11)',
    glowPosA: '82% 40%',
    glowPosB: '90% 78%',
    stroke: '#E8B27A',
  },
  // 4 · 量子電腦 — 深子夜天文台 × 星藍與淡金光暈
  {
    lightBase: 'linear-gradient(135deg, #131E2B 0%, #15252B 52%, #182B2B 100%)',
    darkBase: 'linear-gradient(135deg, #0D141E 0%, #0F1920 52%, #111E20 100%)',
    glowA: 'rgba(169, 188, 214, 0.19)',
    glowB: 'rgba(243, 223, 135, 0.11)',
    glowPosA: '82% 42%',
    glowPosB: '88% 20%',
    stroke: '#A9BCD6',
  },
];

function ResearchHallBackdropComponent({
  domainIndex,
  scrollParallaxY,
  reduceMotion,
}: ResearchHallBackdropProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const safeIdx = Math.max(0, Math.min(DOMAIN_PALETTES.length - 1, domainIndex));

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* 5 層平滑淡入之主題專屬講堂底色與右上偏移氛圍光暈（左側維持深邃低干擾以襯托 3D 標本） */}
      {DOMAIN_PALETTES.map((pal, idx) => {
        const active = idx === safeIdx;
        return (
          <div
            key={idx}
            className="absolute inset-0 transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              opacity: active ? 1 : 0,
              backgroundImage: [
                `radial-gradient(ellipse 52% 56% at ${pal.glowPosA}, ${pal.glowA}, transparent 72%)`,
                `radial-gradient(ellipse 36% 36% at ${pal.glowPosB}, ${pal.glowB}, transparent 72%)`,
                isDark ? pal.darkBase : pal.lightBase,
              ].join(', '),
            }}
          />
        );
      })}

      {/* 左側微壓暗保護層，確保 3D 展台與標題始終保持最高視覺主位與對比 */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(6, 12, 10, 0.24) 0%, rgba(6, 12, 10, 0.08) 54%, transparent 100%)',
        }}
      />

      {/* 右側超細線建築物理藍圖剪影（左側漸隱遮罩防止與 3D 建模搶戲） */}
      <div
        className="absolute inset-y-0 right-0 w-full max-w-[720px]"
        style={{
          maskImage:
            'linear-gradient(to left, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.68) 42%, rgba(0,0,0,0.12) 78%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage:
            'linear-gradient(to left, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.68) 42%, rgba(0,0,0,0.12) 78%, rgba(0,0,0,0) 100%)',
        }}
      >
        <motion.div
          style={reduceMotion ? undefined : { y: scrollParallaxY }}
          className="relative h-full w-full will-change-transform"
        >
          {/* 0 · 一維奈米材料：[001] 六角底面晶格、斜切奈米柱立面與布拉格繞射弧 */}
          <svg
            viewBox="0 0 640 520"
            fill="none"
            className={`absolute inset-0 h-full w-full transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              safeIdx === 0 ? 'opacity-[0.13]' : 'opacity-0'
            }`}
          >
            <g stroke={DOMAIN_PALETTES[0].stroke} strokeWidth="0.85">
              {/* [001] 同心布拉格繞射弧 */}
              <circle cx="520" cy="430" r="140" strokeDasharray="3 6" />
              <circle cx="520" cy="430" r="210" strokeDasharray="5 7" opacity="0.8" />
              <circle cx="520" cy="430" r="285" strokeOpacity="0.6" />
              {/* 六角基底投影 */}
              <polygon points="480,108 518,86 556,108 556,152 518,174 480,152" />
              <polygon points="556,152 594,130 632,152 632,196 594,218 556,196" opacity="0.85" />
              <polygon points="404,152 442,130 480,152 480,196 442,218 404,196" opacity="0.65" />
              {/* 垂直六角奈米柱立面剪影 */}
              <path d="M466 430 V248 L484 234 L502 248 V430" stroke="#F3DF87" strokeWidth="0.95" />
              <path d="M484 234 V430" strokeOpacity="0.55" strokeDasharray="2 5" />
              <path d="M518 430 V206 L540 190 L562 206 V430" strokeWidth="0.95" />
              <path d="M518 206 L540 218 L562 206" strokeOpacity="0.7" />
              <path d="M578 430 V268 L594 256 L610 268 V430" opacity="0.8" />
              <line x1="360" y1="430" x2="635" y2="430" strokeWidth="0.75" />
            </g>
            <g fill="#F3DF87" opacity="0.82" fontFamily="JetBrains Mono, monospace" fontSize="10">
              <text x="466" y="224">[001]</text>
              <text x="372" y="346">2d sinθ = nλ</text>
            </g>
          </svg>

          {/* 1 · 二維鐵磁材料：凡德瓦蜂巢晶層、垂直自旋向量與偶極磁力線 */}
          <svg
            viewBox="0 0 640 520"
            fill="none"
            className={`absolute inset-0 h-full w-full transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              safeIdx === 1 ? 'opacity-[0.135]' : 'opacity-0'
            }`}
          >
            <g stroke={DOMAIN_PALETTES[1].stroke} strokeWidth="0.85">
              {/* 雙層透視六角蜂巢環 */}
              <polygon points="340,295 450,250 580,275 628,332 518,376 388,350" strokeOpacity="0.7" />
              <polygon points="340,220 450,175 580,200 628,257 518,301 388,275" strokeOpacity="0.9" />
              {/* 層間偶極耦合虛線 */}
              <line x1="450" y1="175" x2="450" y2="250" strokeDasharray="3 5" opacity="0.6" />
              <line x1="518" y1="301" x2="518" y2="376" strokeDasharray="3 5" opacity="0.6" />
              <line x1="580" y1="200" x2="580" y2="275" strokeDasharray="3 5" opacity="0.6" />
              {/* 磁偶極弧線場 */}
              <path d="M412 246 C365 130 615 110 568 242" stroke="#F3DF87" strokeOpacity="0.75" strokeDasharray="4 6" />
              <path d="M376 268 C318 90 645 62 608 262" strokeOpacity="0.55" />
              <path d="M430 330 C395 425 575 435 552 330" strokeOpacity="0.55" strokeDasharray="3 5" />
              {/* 對齊垂直自旋箭頭 */}
              <path d="M432 232 V186 M426 194 L432 186 L438 194" stroke="#F3DF87" strokeWidth="1" />
              <path d="M492 222 V176 M486 184 L492 176 L498 184" stroke="#F3DF87" strokeWidth="1" />
              <path d="M552 236 V190 M546 198 L552 190 L558 198" stroke="#F3DF87" strokeWidth="1" />
              <path d="M472 308 V262 M466 270 L472 262 L478 270" strokeWidth="0.95" />
              <path d="M532 320 V274 M526 282 L532 274 L538 282" strokeWidth="0.95" />
            </g>
            <g fill="#F3DF87" opacity="0.82" fontFamily="JetBrains Mono, monospace" fontSize="10">
              <text x="530" y="138">T &lt; Tc · J⊥</text>
              <text x="415" y="394">CrI₃ · ↑↑</text>
            </g>
          </svg>

          {/* 2 · 電致變色：透光光譜曲線 T(λ)、WO₆ 八面體稜線投影與光學孔徑 */}
          <svg
            viewBox="0 0 640 520"
            fill="none"
            className={`absolute inset-0 h-full w-full transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              safeIdx === 2 ? 'opacity-[0.135]' : 'opacity-0'
            }`}
          >
            <g stroke="#7FB3D5" strokeWidth="0.8">
              {/* 光學孔徑同心環 */}
              <circle cx="515" cy="185" r="96" strokeDasharray="3 6" />
              <circle cx="515" cy="185" r="64" stroke="#F3DF87" strokeOpacity="0.65" />
              {/* WO₆ 八面體稜線投影 */}
              <polygon points="515,105 572,185 515,265 458,185" stroke="#F3DF87" strokeWidth="0.95" />
              <line x1="458" y1="185" x2="572" y2="185" strokeDasharray="2 4" />
              <line x1="515" y1="105" x2="515" y2="265" strokeDasharray="2 4" />
              <polygon points="442,145 480,185 442,225 404,185" strokeOpacity="0.6" />
              {/* 透光率光譜曲線座標軸與兩態比較 */}
              <line x1="350" y1="432" x2="622" y2="432" strokeOpacity="0.85" />
              <line x1="350" y1="305" x2="350" y2="432" strokeOpacity="0.85" />
              <path
                d="M350 326 C410 322 465 330 520 338 C565 344 595 352 622 362"
                stroke="#F3DF87"
                strokeWidth="1.05"
              />
              <path
                d="M350 334 C400 350 445 398 505 416 C552 426 590 426 622 424"
                stroke="#7FB3D5"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            </g>
            <g fill="#F3DF87" opacity="0.82" fontFamily="JetBrains Mono, monospace" fontSize="10">
              <text x="358" y="314">T(λ)</text>
              <text x="546" y="330">WO₃</text>
              <text x="540" y="410">LiₓWO₃</text>
            </g>
          </svg>

          {/* 3 · 超級電容器：擬電容循環伏安 CV 曲線與亥姆霍茲雙電層場線 */}
          <svg
            viewBox="0 0 640 520"
            fill="none"
            className={`absolute inset-0 h-full w-full transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              safeIdx === 3 ? 'opacity-[0.135]' : 'opacity-0'
            }`}
          >
            <g stroke={DOMAIN_PALETTES[3].stroke} strokeWidth="0.85">
              {/* CV 循環伏安座標與擬電容矩形迴線 */}
              <line x1="356" y1="245" x2="616" y2="245" strokeOpacity="0.55" strokeDasharray="3 5" />
              <line x1="396" y1="120" x2="396" y2="330" strokeOpacity="0.55" strokeDasharray="3 5" />
              <path
                d="M388 228 C392 162 418 148 492 146 C556 144 590 158 594 186 C598 220 594 252 586 276 C572 308 525 314 456 312 C406 310 386 286 388 228 Z"
                stroke="#F3DF87"
                strokeWidth="1"
              />
              <path
                d="M406 230 C410 178 430 166 492 165 C544 164 572 174 576 198 C580 228 574 258 564 274 C550 292 512 296 458 295 C420 294 404 274 406 230 Z"
                strokeOpacity="0.55"
                strokeDasharray="4 5"
              />
              {/* 亥姆霍茲雙電層平行板與電場線 */}
              <line x1="420" y1="364" x2="420" y2="462" stroke="#F3DF87" strokeWidth="1.2" />
              <line x1="584" y1="364" x2="584" y2="462" stroke="#8ED1C6" strokeWidth="1.2" />
              <line x1="428" y1="378" x2="576" y2="378" strokeDasharray="3 5" />
              <line x1="428" y1="402" x2="576" y2="402" strokeDasharray="3 5" />
              <line x1="428" y1="426" x2="576" y2="426" strokeDasharray="3 5" />
              <line x1="428" y1="450" x2="576" y2="450" strokeDasharray="3 5" />
            </g>
            <g fill="#F3DF87" opacity="0.82" fontFamily="JetBrains Mono, monospace" fontSize="10">
              <text x="404" y="136">I (mA)</text>
              <text x="582" y="262">V</text>
              <text x="406" y="374">+</text>
              <text x="592" y="374">−</text>
              <text x="478" y="476">EDL · C = εA/d</text>
            </g>
          </svg>

          {/* 4 · 量子電腦：渾天布洛赫球經緯儀與矩形位能障穿隧波函數 ψ(x) */}
          <svg
            viewBox="0 0 640 520"
            fill="none"
            className={`absolute inset-0 h-full w-full transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              safeIdx === 4 ? 'opacity-[0.13]' : 'opacity-0'
            }`}
          >
            <g stroke={DOMAIN_PALETTES[4].stroke} strokeWidth="0.85">
              {/* 精密布洛赫球經緯環與極軸 */}
              <circle cx="508" cy="196" r="118" stroke="#F3DF87" strokeDasharray="4 6" strokeOpacity="0.8" />
              <ellipse cx="508" cy="196" rx="118" ry="40" />
              <ellipse cx="508" cy="196" rx="52" ry="118" strokeOpacity="0.7" />
              <line x1="508" y1="54" x2="508" y2="338" stroke="#F3DF87" strokeOpacity="0.75" />
              <line x1="368" y1="196" x2="638" y2="196" strokeOpacity="0.7" />
              <line x1="508" y1="196" x2="572" y2="112" stroke="#F3DF87" strokeWidth="1" />
              {/* 矩形位能障 V₀ 與穿隧衰減波函數 */}
              <path d="M350 440 H456 V362 H524 V440 H630" strokeOpacity="0.75" />
              <path
                d="M350 408 Q368 378 386 408 T422 408 T456 402 C474 416 498 424 524 426 Q542 414 560 426 T596 426 T630 426"
                stroke="#F3DF87"
                strokeWidth="1"
              />
            </g>
            <g fill="#F3DF87" opacity="0.82" fontFamily="JetBrains Mono, monospace" fontSize="10">
              <text x="515" y="64">|0⟩</text>
              <text x="515" y="336">|1⟩</text>
              <text x="483" y="354">V₀</text>
              <text x="358" y="378">ψ(x)</text>
            </g>
          </svg>
        </motion.div>
      </div>
    </div>
  );
}

export const ResearchHallBackdrop = memo(ResearchHallBackdropComponent);
