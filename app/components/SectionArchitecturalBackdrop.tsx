'use client';

import React, { memo, useId } from 'react';
import { useTheme } from '@/app/ThemeContext';

type BackdropVariant = 'publications' | 'about' | 'impact' | 'contact';
type SeamVariant =
  | 'hero-to-research'
  | 'research-to-pubs'
  | 'pubs-to-about'
  | 'about-to-impact'
  | 'impact-to-contact';

type WaveConfig = {
  fillVar: string;
  fillPath: string;
  veilPath: string;
  mistPath: string;
  brassPath: string;
  slatePath: string;
};

const WAVE_CONFIGS: Record<SeamVariant, WaveConfig> = {
  // 頂端反轉單弧 S 曲線：由首屏石灰岩紙面以三層半透明絲緞垂落融入研究展廳
  'hero-to-research': {
    fillVar: 'var(--app-bg)',
    fillPath:
      'M0,-2 L1440,-2 L1440,40 C1060,88 540,18 0,66 Z',
    veilPath:
      'M0,-2 L1440,-2 L1440,56 C1020,24 580,96 0,50 Z',
    mistPath:
      'M0,-2 L1440,-2 L1440,68 C1080,104 460,40 0,80 Z',
    brassPath:
      'M0,66 C540,18 1060,88 1440,40',
    slatePath:
      'M0,50 C580,96 1020,24 1440,56',
  },
  // 五大研究展廳過渡至論文目錄：平滑地平線絲緞層疊，緩衝深淺明度差
  'research-to-pubs': {
    fillVar: 'var(--band-pubs-bg)',
    fillPath:
      'M0,84 C440,104 940,26 1440,56 L1440,122 L0,122 Z',
    veilPath:
      'M0,64 C480,28 960,92 1440,42 L1440,122 L0,122 Z',
    mistPath:
      'M0,48 C520,86 920,14 1440,38 L1440,122 L0,122 Z',
    brassPath:
      'M0,84 C440,104 940,26 1440,56',
    slatePath:
      'M0,64 C480,28 960,92 1440,42',
  },
  // 論文目錄過渡至暖礦石學術歷程：反向舒緩單弧曲線
  'pubs-to-about': {
    fillVar: 'var(--band-about-bg)',
    fillPath:
      'M0,52 C460,22 960,98 1440,62 L1440,122 L0,122 Z',
    veilPath:
      'M0,68 C420,94 980,28 1440,52 L1440,122 L0,122 Z',
    mistPath:
      'M0,38 C500,12 940,86 1440,44 L1440,122 L0,122 Z',
    brassPath:
      'M0,52 C460,22 960,98 1440,62',
    slatePath:
      'M0,68 C420,94 980,28 1440,52',
  },
  // 暖礦石學術歷程過渡至冷霧藍學術影響力：交錯雙緞光絲
  'about-to-impact': {
    fillVar: 'var(--band-impact-bg)',
    fillPath:
      'M0,78 C460,96 920,26 1440,64 L1440,122 L0,122 Z',
    veilPath:
      'M0,60 C480,26 980,88 1440,48 L1440,122 L0,122 Z',
    mistPath:
      'M0,46 C520,80 940,16 1440,42 L1440,122 L0,122 Z',
    brassPath:
      'M0,78 C460,96 920,26 1440,64',
    slatePath:
      'M0,60 C480,26 980,88 1440,48',
  },
  // 黃昏地平線大弧度曲線，柔順收束至深普魯士黑曜石聯絡頁尾
  'impact-to-contact': {
    fillVar: 'var(--band-contact-bg)',
    fillPath:
      'M0,54 C440,94 1000,94 1440,48 L1440,122 L0,122 Z',
    veilPath:
      'M0,44 C480,68 960,96 1440,36 L1440,122 L0,122 Z',
    mistPath:
      'M0,34 C500,82 940,78 1440,26 L1440,122 L0,122 Z',
    brassPath:
      'M0,54 C440,94 1000,94 1440,48',
    slatePath:
      'M0,44 C480,68 960,96 1440,36',
  },
};

/** 滿版三層半透明絲緞貝茲接縫：交錯淡出金藍絲線，消除硬切邊界與亮暗斷層 */
function SectionInterlockSeamComponent({ variant }: { variant: SeamVariant }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const brassGradId = `seam-brass-${rawId}`;
  const slateGradId = `seam-slate-${rawId}`;

  const cfg = WAVE_CONFIGS[variant];
  const isTwilight = variant === 'impact-to-contact';
  const isTopSeam = variant === 'hero-to-research';
  const isDarkTop = variant === 'research-to-pubs' || isTopSeam;
  const isHighContrast = isTopSeam || variant === 'research-to-pubs' || isTwilight;

  const brassStroke = isDark || isTwilight || isDarkTop ? '#F3DF87' : '#C88A2B';
  const slateStroke = isDark || isTwilight || isDarkTop ? '#8CB6D9' : '#1B4965';
  const mistOpacity = isDark ? 0.22 : isHighContrast ? 0.16 : 0.28;
  const veilOpacity = isDark ? 0.44 : isHighContrast ? 0.36 : 0.54;
  const brassOpacity = isTwilight ? 0.72 : isDarkTop ? 0.68 : isDark ? 0.5 : 0.56;
  const slateOpacity = isTwilight ? 0.44 : isDarkTop ? 0.4 : isDark ? 0.34 : 0.34;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 z-[5] w-full ${
        isTopSeam
          ? '-top-px h-16 sm:h-20 md:h-[104px]'
          : '-bottom-px h-16 sm:h-20 md:h-[104px]'
      }`}
      style={{ contain: 'layout paint style' }}
    >
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        fill="none"
        className="block h-full w-full"
      >
        <defs>
          <linearGradient
            id={brassGradId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="1440"
            y2="0"
          >
            <stop offset="0%" stopColor={brassStroke} stopOpacity="0" />
            <stop offset="18%" stopColor={brassStroke} stopOpacity={brassOpacity} />
            <stop offset="82%" stopColor={brassStroke} stopOpacity={brassOpacity} />
            <stop offset="100%" stopColor={brassStroke} stopOpacity="0" />
          </linearGradient>
          <linearGradient
            id={slateGradId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="1440"
            y2="0"
          >
            <stop offset="0%" stopColor={slateStroke} stopOpacity="0" />
            <stop offset="24%" stopColor={slateStroke} stopOpacity={slateOpacity} />
            <stop offset="76%" stopColor={slateStroke} stopOpacity={slateOpacity} />
            <stop offset="100%" stopColor={slateStroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={cfg.mistPath} style={{ fill: cfg.fillVar }} fillOpacity={mistOpacity} />
        <path d={cfg.veilPath} style={{ fill: cfg.fillVar }} fillOpacity={veilOpacity} />
        <path
          d={cfg.slatePath}
          stroke={`url(#${slateGradId})`}
          strokeWidth="0.85"
          vectorEffect="non-scaling-stroke"
        />
        <path d={cfg.fillPath} style={{ fill: cfg.fillVar }} />
        <path
          d={cfg.brassPath}
          stroke={`url(#${brassGradId})`}
          strokeWidth="1.15"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

export const SectionInterlockSeam = memo(SectionInterlockSeamComponent);

/** 連續統一底色搭配柔光流線絲帶背景：取消垂直分割牆，兼顧流線美感與高閱讀對比 */
function SectionArchitecturalBackdropComponent({ variant }: { variant: BackdropVariant }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const slate = isDark ? '#8CB6D9' : '#1B4965';
  const brass = isDark ? '#F3DF87' : '#C88A2B';

  if (variant === 'publications') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          contain: 'layout paint style',
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 120px, black calc(100% - 140px), transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 120px, black calc(100% - 140px), transparent 100%)',
        }}
      >
        {/* 僅於標題區上緣保留柔和氛圍與右上三道流線，確保中央論文閱讀區純淨無雜訊 */}
        <div className="archival-paper-grain absolute inset-0" />
        <div
          className="absolute inset-x-0 top-0 h-[280px]"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(ellipse 68% 90% at 88% 0%, rgba(127, 162, 199, 0.11), transparent 72%), radial-gradient(ellipse 46% 70% at 14% 12%, rgba(243, 223, 135, 0.05), transparent 72%)'
              : 'radial-gradient(ellipse 68% 90% at 88% 0%, rgba(27, 73, 101, 0.075), transparent 72%), radial-gradient(ellipse 46% 70% at 14% 12%, rgba(200, 138, 43, 0.055), transparent 72%)',
            maskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
          }}
        />
        <svg
          viewBox="0 0 1440 240"
          preserveAspectRatio="xMidYMin slice"
          fill="none"
          className={`absolute inset-x-0 top-0 h-[280px] w-full ${
            isDark ? 'opacity-[0.16]' : 'opacity-[0.13]'
          }`}
        >
          <path d="M560,210 C820,165 1040,42 1440,56" stroke={slate} strokeWidth="1.2" />
          <path d="M640,224 C890,178 1090,64 1440,78" stroke={brass} strokeWidth="1.0" />
          <path d="M740,236 C960,192 1150,88 1440,104" stroke={slate} strokeWidth="0.85" strokeDasharray="4 6" />
        </svg>
      </div>
    );
  }

  if (variant === 'about') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          contain: 'layout paint style',
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 150px, black calc(100% - 160px), transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 150px, black calc(100% - 160px), transparent 100%)',
        }}
      >
        {/* 統一暖砂岩底色上的有機柔光暈，無硬邊分割線 */}
        <div className="archival-paper-grain absolute inset-0" />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(ellipse 60% 52% at 12% 16%, rgba(243, 223, 135, 0.075), transparent 70%), radial-gradient(ellipse 62% 58% at 90% 82%, rgba(127, 162, 199, 0.1), transparent 72%)'
              : 'radial-gradient(ellipse 60% 52% at 12% 16%, rgba(200, 138, 43, 0.085), transparent 70%), radial-gradient(ellipse 62% 58% at 90% 82%, rgba(27, 73, 101, 0.08), transparent 72%)',
          }}
        />
        {/* 五道如絲綢般斜向貫穿的流線絲帶，串起職涯時間軸與榮譽區塊 */}
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          className={`absolute inset-0 h-full w-full ${
            isDark ? 'opacity-[0.18]' : 'opacity-[0.16]'
          }`}
        >
          <path d="M-80,140 C260,90 480,360 760,420 C1040,480 1240,680 1520,760" stroke={slate} strokeWidth="1.25" />
          <path d="M-80,185 C280,135 500,400 780,460 C1060,520 1260,720 1520,805" stroke={brass} strokeWidth="1.15" />
          <path d="M-80,230 C300,180 520,440 800,500 C1080,560 1280,760 1520,850" stroke={slate} strokeWidth="0.95" />
          <path d="M-80,275 C320,225 540,480 820,540 C1100,600 1300,800 1520,895" stroke={slate} strokeWidth="0.8" strokeOpacity="0.7" />
          <path d="M-80,320 C340,270 560,520 840,580 C1120,640 1320,840 1520,940" stroke={brass} strokeWidth="0.8" strokeOpacity="0.65" strokeDasharray="5 7" />
        </svg>
      </div>
    );
  }

  if (variant === 'impact') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          contain: 'layout paint style',
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 170px, black calc(100% - 160px), transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 170px, black calc(100% - 160px), transparent 100%)',
        }}
      >
        {/* 冷霧普魯士藍與暖香檳柔光池，取代生硬的直線分欄 */}
        <div className="archival-paper-grain absolute inset-0" />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(ellipse 58% 55% at 86% 18%, rgba(127, 162, 199, 0.14), transparent 72%), radial-gradient(ellipse 52% 52% at 12% 84%, rgba(243, 223, 135, 0.07), transparent 72%)'
              : 'radial-gradient(ellipse 58% 55% at 86% 18%, rgba(27, 73, 101, 0.1), transparent 72%), radial-gradient(ellipse 52% 52% at 12% 84%, rgba(200, 138, 43, 0.08), transparent 72%)',
          }}
        />
        {/* 雙組諧波干涉流線，呼應光學與量子波動主題 */}
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          className={`absolute inset-0 h-full w-full ${
            isDark ? 'opacity-[0.20]' : 'opacity-[0.17]'
          }`}
        >
          {/* 右上流線組 */}
          <path d="M520,-20 C760,90 960,260 1200,240 C1340,228 1420,160 1520,130" stroke={slate} strokeWidth="1.25" />
          <path d="M580,-20 C810,120 1000,295 1230,275 C1360,264 1435,202 1520,174" stroke={brass} strokeWidth="1.15" />
          <path d="M640,-20 C860,150 1040,330 1260,310 C1380,298 1450,244 1520,218" stroke={slate} strokeWidth="0.9" strokeDasharray="4 6" />
          {/* 左下流線組 */}
          <path d="M-80,580 C180,540 380,690 640,760 C860,820 1020,860 1160,920" stroke={slate} strokeWidth="1.2" />
          <path d="M-80,630 C170,590 370,740 630,810 C840,866 990,896 1110,940" stroke={brass} strokeWidth="1.05" />
          <path d="M-80,680 C160,640 360,790 620,860 C800,908 930,930 1040,960" stroke={slate} strokeWidth="0.85" strokeOpacity="0.7" />
        </svg>
      </div>
    );
  }

  // contact — 深普魯士黑曜石絲絨暮光與五道金藍地平線流線
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        contain: 'layout paint style',
        maskImage:
          'linear-gradient(to bottom, transparent 0%, black 140px, black 100%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, transparent 0%, black 140px, black 100%)',
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            'radial-gradient(ellipse 56% 62% at 18% 28%, rgba(243, 223, 135, 0.095), transparent 70%)',
            'radial-gradient(ellipse 58% 58% at 88% 76%, rgba(140, 182, 217, 0.12), transparent 72%)',
          ].join(', '),
        }}
      />
      <svg
        viewBox="0 0 1440 720"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        className="absolute inset-0 h-full w-full opacity-[0.16]"
      >
        <path d="M-80,90 C280,140 520,410 860,460 C1140,502 1320,390 1520,360" stroke="#9BC1DC" strokeWidth="1.25" />
        <path d="M-80,136 C295,186 535,456 875,506 C1155,548 1335,436 1520,406" stroke="#F3DF87" strokeWidth="1.15" />
        <path d="M-80,182 C310,232 550,502 890,552 C1170,594 1350,482 1520,452" stroke="#9BC1DC" strokeWidth="0.95" />
        <path d="M-80,228 C325,278 565,548 905,598 C1185,640 1365,528 1520,498" stroke="#9BC1DC" strokeWidth="0.8" strokeOpacity="0.65" />
        <path d="M-80,274 C340,324 580,594 920,644 C1200,686 1380,574 1520,544" stroke="#F3DF87" strokeWidth="0.8" strokeOpacity="0.6" strokeDasharray="5 7" />
      </svg>
    </div>
  );
}

export const SectionArchitecturalBackdrop = memo(SectionArchitecturalBackdropComponent);
