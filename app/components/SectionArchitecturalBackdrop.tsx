'use client';

import React, { memo } from 'react';
import { useTheme } from '@/app/ThemeContext';

type BackdropVariant = 'publications' | 'about' | 'impact' | 'contact';
type SeamVariant =
  | 'research-to-pubs'
  | 'pubs-to-about'
  | 'about-to-impact'
  | 'impact-to-contact';

const IMPACT_GRID_LIGHT =
  'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2740%27 height=%2740%27 viewBox=%270 0 40 40%27%3E%3Cpath d=%27M40 0 H0 V40%27 fill=%27none%27 stroke=%27%231B4965%27 stroke-opacity=%270.06%27 stroke-width=%271%27/%3E%3Cpath d=%27M0 0 H4 M0 0 V4%27 fill=%27none%27 stroke=%27%231B4965%27 stroke-opacity=%270.14%27 stroke-width=%271%27/%3E%3C/svg%3E")';

const IMPACT_GRID_DARK =
  'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2740%27 height=%2740%27 viewBox=%270 0 40 40%27%3E%3Cpath d=%27M40 0 H0 V40%27 fill=%27none%27 stroke=%27%237FA2C7%27 stroke-opacity=%270.07%27 stroke-width=%271%27/%3E%3Cpath d=%27M0 0 H4 M0 0 V4%27 fill=%27none%27 stroke=%27%237FA2C7%27 stroke-opacity=%270.16%27 stroke-width=%271%27/%3E%3C/svg%3E")';

function RegistrationCross({
  className,
  style,
  color,
}: {
  className?: string;
  style?: React.CSSProperties;
  color: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 11 11"
      className={className}
      style={style}
      fill="none"
    >
      <path d="M5.5 0 V11 M0 5.5 H11" stroke={color} strokeWidth="1" />
    </svg>
  );
}

/** 區塊與區塊之間的建築階梯咬合接縫：以連續色塊肩部、細線與黃銅刻度建立視覺脈絡 */
function SectionInterlockSeamComponent({ variant }: { variant: SeamVariant }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const ruleColor = isDark ? 'rgba(127, 162, 199, 0.25)' : 'rgba(27, 73, 101, 0.22)';
  const slateBar = isDark ? '#7FA2C7' : '#1B4965';
  const brass = isDark ? '#F3DF87' : '#C88A2B';

  if (variant === 'research-to-pubs') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-6"
        style={{ contain: 'layout paint style' }}
      >
        <div
          className="absolute inset-x-0 top-0 h-px"
          style={{ backgroundColor: ruleColor }}
        />
        <div
          className="absolute left-0 top-0 h-[3px] w-[55%] lg:w-[calc(50%-176px)]"
          style={{ backgroundColor: slateBar, opacity: isDark ? 0.58 : 0.72 }}
        />
        <div
          className="absolute top-0 h-[3px] w-16 left-[55%] lg:left-[calc(50%-176px)]"
          style={{ backgroundColor: brass }}
        />
        <RegistrationCross
          className="hidden xl:block absolute top-[7px] h-[11px] w-[11px] -translate-x-1/2"
          style={{ left: 'calc(50% - 576px)', opacity: isDark ? 0.45 : 0.38 }}
          color={slateBar}
        />
        <RegistrationCross
          className="hidden xl:block absolute top-[7px] h-[11px] w-[11px] -translate-x-1/2"
          style={{ left: 'calc(50% + 576px)', opacity: isDark ? 0.45 : 0.38 }}
          color={slateBar}
        />
      </div>
    );
  }

  if (variant === 'pubs-to-about') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-7"
        style={{ contain: 'layout paint style' }}
      >
        <div
          className="absolute inset-x-0 bottom-0 h-px"
          style={{ backgroundColor: ruleColor }}
        />
        {/* 桌面版：斜切砂岩左肩，精準咬合下方 #about 左欄建築色塊 */}
        <div className="hidden lg:block">
          <div
            className="absolute bottom-0 left-0 h-[28px] w-[calc(50%-176px)]"
            style={{
              backgroundColor: 'var(--band-about-left)',
              clipPath: 'polygon(0 0, calc(100% - 28px) 0, 100% 100%, 0 100%)',
            }}
          />
          <div
            className="absolute left-0 top-0 h-px w-[calc(50%-204px)]"
            style={{ backgroundColor: ruleColor }}
          />
          <div
            className="absolute top-0 h-[2px] w-10"
            style={{
              left: 'calc(50% - 244px)',
              backgroundColor: brass,
            }}
          />
        </div>
        {/* 手機與平板：左側階梯色條 */}
        <div
          className="absolute bottom-0 left-0 h-3 w-[55%] lg:hidden"
          style={{
            backgroundColor: 'var(--band-about-left)',
            borderTop: `1px solid ${ruleColor}`,
          }}
        />
      </div>
    );
  }

  if (variant === 'about-to-impact') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-8"
        style={{ contain: 'layout paint style' }}
      >
        {/* 桌面版：斜切霧藍右肩，精準咬合下方 #impact 右側色塊 */}
        <div className="hidden lg:block">
          <div
            className="absolute bottom-0 right-0 h-[32px]"
            style={{
              left: 'calc(50% + 48px)',
              backgroundColor: 'var(--band-impact-block)',
              clipPath: 'polygon(30px 0, 100% 0, 100% 100%, 0 100%)',
            }}
          />
          <div
            className="absolute right-0 top-0 h-px"
            style={{
              left: 'calc(50% + 78px)',
              backgroundColor: ruleColor,
            }}
          />
          <div
            className="absolute top-0 h-[2px] w-12"
            style={{
              left: 'calc(50% + 78px)',
              backgroundColor: brass,
            }}
          />
        </div>
        {/* 手機與平板：右側階梯色條 */}
        <div
          className="absolute bottom-0 right-0 h-3 w-[55%] lg:hidden"
          style={{
            backgroundColor: 'var(--band-impact-block)',
            borderTop: `1px solid ${ruleColor}`,
          }}
        />
      </div>
    );
  }

  // impact-to-contact
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-9"
      style={{ contain: 'layout paint style' }}
    >
      {/* 桌面版：斜切深普魯士左肩，搭配黃銅收邊咬合頁尾聯絡區塊 */}
      <div className="hidden lg:block">
        <div
          className="absolute bottom-0 left-0 h-[36px] w-[calc(50%-88px)]"
          style={{
            backgroundColor: 'var(--band-contact-block)',
            clipPath: 'polygon(0 0, calc(100% - 34px) 0, 100% 100%, 0 100%)',
          }}
        />
        <div
          className="absolute left-0 top-0 h-[1.5px] w-[calc(50%-122px)]"
          style={{ backgroundColor: brass, opacity: isDark ? 0.85 : 0.92 }}
        />
        <div
          className="absolute bottom-0 right-0 h-[8px]"
          style={{
            left: 'calc(50% - 88px)',
            backgroundColor: 'var(--band-contact-bg)',
          }}
        />
      </div>
      {/* 手機與平板：俐落全寬斜切暗色過渡 */}
      <div
        className="absolute inset-x-0 bottom-0 h-4 lg:hidden"
        style={{
          backgroundColor: 'var(--band-contact-bg)',
          clipPath: 'polygon(0 35%, 56% 0, 100% 45%, 100% 100%, 0 100%)',
          borderTop: `1px solid ${brass}`,
        }}
      />
    </div>
  );
}

export const SectionInterlockSeam = memo(SectionInterlockSeamComponent);

/** 專書連續建築底層：為論文以下各區塊提供專屬色塊、製圖細線與外框基準軸，同時維持論文閱讀區純淨 */
function SectionArchitecturalBackdropComponent({ variant }: { variant: BackdropVariant }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const datumRule = isDark ? 'rgba(127, 162, 199, 0.16)' : 'rgba(27, 73, 101, 0.16)';
  const outerRail = isDark ? 'rgba(127, 162, 199, 0.16)' : 'rgba(27, 73, 101, 0.14)';

  if (variant === 'publications') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ contain: 'layout paint style' }}
      >
        {/* 僅於寬螢幕內容區 max-w-6xl 之外的左右裝訂邊色塊，確保中央書目區零視覺干擾 */}
        <div
          className="hidden xl:block absolute inset-y-0 left-0"
          style={{
            width: 'calc(50% - 576px)',
            backgroundColor: 'var(--band-pubs-margin)',
            borderRight: '1px solid var(--band-pubs-rule)',
          }}
        />
        <div
          className="hidden xl:block absolute inset-y-0 right-0"
          style={{
            width: 'calc(50% - 576px)',
            backgroundColor: 'var(--band-pubs-margin)',
            borderLeft: '1px solid var(--band-pubs-rule)',
          }}
        />
        {/* 頁首低對比氛圍暈染，向下平滑淡出至純紙面 */}
        <div
          className="absolute inset-x-0 top-0 h-[230px]"
          style={{
            backgroundImage: isDark
              ? 'linear-gradient(118deg, rgba(127, 162, 199, 0.09) 0%, rgba(127, 162, 199, 0.02) 48%, rgba(243, 223, 135, 0.04) 100%)'
              : 'linear-gradient(118deg, rgba(27, 73, 101, 0.07) 0%, rgba(27, 73, 101, 0.015) 48%, rgba(200, 138, 43, 0.05) 100%)',
            maskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
          }}
        />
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
        {/* 桌面版：左側暖砂岩建築直柱色塊與垂直晶柱溝槽細線 */}
        <div
          className="hidden lg:block absolute inset-y-0 left-0"
          style={{
            width: 'calc(50% - 176px)',
            backgroundColor: 'var(--band-about-left)',
            backgroundImage: isDark
              ? 'repeating-linear-gradient(90deg, rgba(127, 162, 199, 0.06) 0 1px, transparent 1px 44px)'
              : 'repeating-linear-gradient(90deg, rgba(27, 73, 101, 0.055) 0 1px, transparent 1px 44px)',
            borderRight: `1px solid ${datumRule}`,
          }}
        />
        {/* 手機與平板：上方暖砂岩頁帶 */}
        <div
          className="lg:hidden absolute inset-x-0 top-0 h-[360px]"
          style={{
            backgroundColor: 'var(--band-about-left)',
            backgroundImage: isDark
              ? 'repeating-linear-gradient(90deg, rgba(127, 162, 199, 0.05) 0 1px, transparent 1px 40px)'
              : 'repeating-linear-gradient(90deg, rgba(27, 73, 101, 0.045) 0 1px, transparent 1px 40px)',
            borderBottom: `1px solid ${datumRule}`,
          }}
        />
        {/* 右上普魯士藍與古銅微光角隅 */}
        <div
          className="absolute right-0 top-0 h-[360px] w-[420px]"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(ellipse 80% 75% at 88% 12%, rgba(127, 162, 199, 0.12), transparent 68%), radial-gradient(ellipse 50% 45% at 74% 38%, rgba(243, 223, 135, 0.06), transparent 72%)'
              : 'radial-gradient(ellipse 80% 75% at 88% 12%, rgba(27, 73, 101, 0.09), transparent 68%), radial-gradient(ellipse 50% 45% at 74% 38%, rgba(200, 138, 43, 0.07), transparent 72%)',
          }}
        />
        {/* 右側與論文區對齊之連續外框基準線 */}
        <div
          className="hidden xl:block absolute inset-y-0"
          style={{
            left: 'calc(50% + 576px)',
            borderLeft: `1px solid ${outerRail}`,
          }}
        />
        {/* 右上精緻六角晶體對稱製圖紋樣 */}
        <svg
          viewBox="0 0 360 360"
          className={`absolute -right-20 top-8 h-[320px] w-[320px] ${
            isDark ? 'text-[#8CB6D9] opacity-[0.13]' : 'text-[#1B4965] opacity-[0.11]'
          }`}
        >
          <circle cx="180" cy="180" r="144" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 6" />
          <polygon points="180,45 297,112 297,248 180,315 63,248 63,112" fill="none" stroke="currentColor" strokeWidth="1" />
          <polygon points="180,82 265,131 265,229 180,278 95,229 95,131" fill="none" stroke={isDark ? '#F3DF87' : '#C88A2B'} strokeWidth="0.9" />
          <circle cx="180" cy="180" r="46" fill="none" stroke="currentColor" strokeWidth="0.9" />
          <line x1="180" y1="20" x2="180" y2="340" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 6" />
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
        {/* 桌面版：右側抬升之冷霧普魯士藍建築色塊 */}
        <div
          className="hidden lg:block absolute inset-y-0 right-0"
          style={{
            left: 'calc(50% + 48px)',
            backgroundColor: 'var(--band-impact-block)',
            borderLeft: `1px solid ${isDark ? 'rgba(127, 162, 199, 0.18)' : 'rgba(27, 73, 101, 0.16)'}`,
          }}
        />
        {/* 全幅極細 40×40 工程準星方格磁磚（邊緣清晰、中央閱讀處柔和退讓） */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark ? IMPACT_GRID_DARK : IMPACT_GRID_LIGHT,
            backgroundSize: '40px 40px',
            backgroundRepeat: 'repeat',
            maskImage:
              'radial-gradient(ellipse 85% 70% at 50% 58%, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.92) 78%, rgba(0,0,0,1) 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 85% 70% at 50% 58%, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.92) 78%, rgba(0,0,0,1) 100%)',
          }}
        />
        {/* 左上冷灰藍微光暈 */}
        <div
          className="absolute left-0 top-0 h-[360px] w-[520px]"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(ellipse 75% 70% at 18% 12%, rgba(127, 162, 199, 0.11), transparent 72%)'
              : 'radial-gradient(ellipse 75% 70% at 18% 12%, rgba(27, 73, 101, 0.08), transparent 72%)',
          }}
        />
        {/* 左側與論文區對齊之連續外框基準線 */}
        <div
          className="hidden xl:block absolute inset-y-0"
          style={{
            left: 'calc(50% - 576px)',
            borderRight: `1px solid ${outerRail}`,
          }}
        />
        {/* 右上雙軌道量角羅盤線稿 */}
        <svg
          viewBox="0 0 340 340"
          className={`absolute -right-20 top-8 h-[300px] w-[300px] ${
            isDark ? 'text-[#8CB6D9] opacity-[0.18]' : 'text-[#1B4965] opacity-[0.14]'
          }`}
        >
          <circle cx="170" cy="170" r="138" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 8" />
          <circle cx="170" cy="170" r="98" fill="none" stroke={isDark ? '#F3DF87' : '#C88A2B'} strokeWidth="1" />
          <circle cx="170" cy="170" r="56" fill="none" stroke="currentColor" strokeWidth="0.7" />
          <line x1="170" y1="16" x2="170" y2="324" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 6" />
          <line x1="16" y1="170" x2="324" y2="170" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 6" />
          <circle cx="170" cy="32" r="3.5" fill={isDark ? '#F3DF87' : '#C88A2B'} />
        </svg>
      </div>
    );
  }

  // contact — 深普魯士黑曜石版本頁尾
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ contain: 'layout paint style' }}
    >
      {/* 桌面版：左側建築版本色塊搭配斜向細黃銅剖面線 */}
      <div
        className="hidden lg:block absolute inset-y-0 left-0"
        style={{
          width: 'calc(50% - 88px)',
          backgroundColor: 'var(--band-contact-block)',
          backgroundImage: [
            'radial-gradient(ellipse 80% 60% at 22% 18%, rgba(243, 223, 135, 0.08), transparent 70%)',
            'repeating-linear-gradient(-38deg, rgba(243, 223, 135, 0.048) 0 1px, transparent 1px 34px)',
          ].join(', '),
          borderRight: '1px solid rgba(255, 255, 255, 0.12)',
        }}
      />
      {/* 手機與平板：上方微光斜線質感 */}
      <div
        className="lg:hidden absolute inset-x-0 top-0 h-[340px]"
        style={{
          backgroundImage: [
            'radial-gradient(ellipse 75% 65% at 20% 10%, rgba(243, 223, 135, 0.08), transparent 70%)',
            'repeating-linear-gradient(-38deg, rgba(243, 223, 135, 0.042) 0 1px, transparent 1px 34px)',
          ].join(', '),
        }}
      />
      {/* 右下雙校區經緯座標同心經緯弧 */}
      <svg
        viewBox="0 0 380 340"
        fill="none"
        className="absolute -bottom-16 -right-12 h-[320px] w-[360px] opacity-[0.13]"
      >
        <circle cx="290" cy="250" r="92" stroke="#9BC1DC" strokeWidth="1" strokeDasharray="3 6" />
        <circle cx="290" cy="250" r="146" stroke="#9BC1DC" strokeWidth="0.9" />
        <circle cx="290" cy="250" r="204" stroke="#F3DF87" strokeWidth="0.9" strokeDasharray="5 8" />
        <line x1="290" y1="30" x2="290" y2="340" stroke="#9BC1DC" strokeWidth="0.7" />
        <line x1="70" y1="250" x2="380" y2="250" stroke="#9BC1DC" strokeWidth="0.7" />
        <circle cx="242" cy="192" r="3" fill="#F3DF87" />
        <text
          x="104"
          y="242"
          fill="#F3DF87"
          fontFamily="JetBrains Mono, monospace"
          fontSize="10"
          letterSpacing="0.08em"
        >
          24.81°N · 121.72°E
        </text>
      </svg>
    </div>
  );
}

export const SectionArchitecturalBackdrop = memo(SectionArchitecturalBackdropComponent);
