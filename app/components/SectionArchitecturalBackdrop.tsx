'use client';

import React, { memo } from 'react';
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
  brassPath: string;
  slatePath: string;
};

const WAVE_CONFIGS: Record<SeamVariant, WaveConfig> = {
  // 頂端反轉 S 曲線：由首屏石灰岩紙面優雅垂落融入五間研究展廳
  'hero-to-research': {
    fillVar: 'var(--app-bg)',
    fillPath:
      'M0,0 L1440,0 L1440,34 C1180,62 940,18 640,26 C360,34 180,68 0,46 Z',
    brassPath:
      'M0,46 C180,68 360,34 640,26 C940,18 1180,62 1440,34',
    slatePath:
      'M0,54 C185,76 365,42 645,34 C945,26 1185,70 1440,42',
  },
  // 低左 → 右中優雅揚起 → 右緣平穩收束，完整銜接五大研究展廳與論文目錄
  'research-to-pubs': {
    fillVar: 'var(--band-pubs-bg)',
    fillPath:
      'M0,62 C260,84 520,24 840,22 C1110,20 1280,58 1440,48 L1440,88 L0,88 Z',
    brassPath:
      'M0,62 C260,84 520,24 840,22 C1110,20 1280,58 1440,48',
    slatePath:
      'M0,54 C280,76 540,14 860,15 C1120,16 1290,50 1440,40',
  },
  // 反向柔和 S 曲線，從純淨書目過渡至暖礦石學術歷程
  'pubs-to-about': {
    fillVar: 'var(--band-about-bg)',
    fillPath:
      'M0,28 C310,12 600,66 940,66 C1180,66 1320,42 1440,36 L1440,88 L0,88 Z',
    brassPath:
      'M0,28 C310,12 600,66 940,66 C1180,66 1320,42 1440,36',
    slatePath:
      'M0,36 C300,20 590,74 930,73 C1175,72 1315,50 1440,44',
  },
  // 中央柔和隆起弧線，自暖砂岩過渡至冷霧普魯士藍學術影響力
  'about-to-impact': {
    fillVar: 'var(--band-impact-bg)',
    fillPath:
      'M0,60 C290,78 520,24 800,24 C1080,24 1260,64 1440,54 L1440,88 L0,88 Z',
    brassPath:
      'M0,60 C290,78 520,24 800,24 C1080,24 1260,64 1440,54',
    slatePath:
      'M0,52 C290,70 520,16 800,17 C1085,18 1260,56 1440,46',
  },
  // 黃昏地平線大弧度曲線，收束至深普魯士黑曜石聯絡頁尾
  'impact-to-contact': {
    fillVar: 'var(--band-contact-bg)',
    fillPath:
      'M0,30 C240,18 430,66 700,66 C980,66 1180,20 1440,22 L1440,88 L0,88 Z',
    brassPath:
      'M0,30 C240,18 430,66 700,66 C980,66 1180,20 1440,22',
    slatePath:
      'M0,22 C245,10 435,58 705,58 C985,58 1185,13 1440,15',
  },
};

/** 滿版流線型貝茲 S 曲線接縫：消除硬切水平線與區塊割裂感，讓全頁底色如流體般自然銜接 */
function SectionInterlockSeamComponent({ variant }: { variant: SeamVariant }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const cfg = WAVE_CONFIGS[variant];
  const isTwilight = variant === 'impact-to-contact';
  const isTopSeam = variant === 'hero-to-research';
  const isDarkTop = variant === 'research-to-pubs' || isTopSeam;

  const brassStroke = isDark || isTwilight || isDarkTop ? '#F3DF87' : '#C88A2B';
  const slateStroke = isDark || isTwilight || isDarkTop ? '#8CB6D9' : '#1B4965';
  const brassOpacity = isTwilight ? 0.85 : isDarkTop ? 0.72 : isDark ? 0.56 : 0.62;
  const slateOpacity = isTwilight ? 0.5 : isDarkTop ? 0.44 : isDark ? 0.36 : 0.34;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 z-[5] w-full ${
        isTopSeam
          ? '-top-px h-12 sm:h-16 md:h-[72px]'
          : '-bottom-px h-12 sm:h-16 md:h-[76px]'
      }`}
      style={{ contain: 'layout paint style' }}
    >
      <svg
        viewBox="0 0 1440 88"
        preserveAspectRatio="none"
        fill="none"
        className="block h-full w-full"
      >
        <path d={cfg.fillPath} style={{ fill: cfg.fillVar }} />
        <path
          d={cfg.slatePath}
          stroke={slateStroke}
          strokeOpacity={slateOpacity}
          strokeWidth="0.9"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={cfg.brassPath}
          stroke={brassStroke}
          strokeOpacity={brassOpacity}
          strokeWidth="1.25"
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
        style={{ contain: 'layout paint style' }}
      >
        {/* 僅於標題區上緣保留柔和氛圍與右上三道流線，確保中央論文閱讀區純淨無雜訊 */}
        <div className="archival-paper-grain absolute inset-0" />
        <div
          className="absolute inset-x-0 top-0 h-[220px]"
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
          className={`absolute inset-x-0 top-0 h-[220px] w-full ${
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
        style={{ contain: 'layout paint style' }}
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
        style={{ contain: 'layout paint style' }}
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
      style={{ contain: 'layout paint style' }}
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
