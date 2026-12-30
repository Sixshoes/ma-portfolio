'use client';

import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { ResearchDomainConfig } from '@/lib/researchDomains';
import { ResearchPhysicsGlyph } from './ResearchPhysicsGlyph';

const ThreePhysicsStage = dynamic(
  () => import('./ThreePhysicsStage').then((mod) => mod.ThreePhysicsStage),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-sm text-[#BFD3C8]">
        載入 3D 物理模型中… / Loading 3D specimen…
      </div>
    ),
  },
);

type StageDomainStat = {
  domain: ResearchDomainConfig;
  count: number;
  citations: number;
};

type StageResearchItem = {
  title: string;
  desc: string;
};

type ThreePhysicsStageShellProps = {
  domainStats: StageDomainStat[];
  otherDomainStat?: StageDomainStat;
  researchItems: StageResearchItem[];
  selectedIdx: number;
  onSelectIdx: (idx: number) => void;
  activeDomainId: string | null;
  lang: 'en' | 'zh';
  isMobile: boolean;
  onFilterByDomain: (domainId: string) => void;
  onFilterByKeyword: (keyword: string) => void;
};

const SPECIMEN_TIPS: Array<{ zh: string; en: string }> = [
  {
    zh: '切換晶面稜線以檢視六角 [001] 成長軸。',
    en: 'Toggle facet edges to inspect the hexagonal [001] growth axes.',
  },
  {
    zh: '比較居禮溫度以下鐵磁有序與以上熱擾動失序自旋。',
    en: 'Compare ordered spins below Tc against thermal disorder above Tc.',
  },
  {
    zh: '拖曳偏壓滑桿觀察 Li⁺ 嵌脫與 WO₆ 著色切換。',
    en: 'Slide bias to watch Li⁺ intercalation and WO₆ coloration.',
  },
  {
    zh: '切換充放電檢視正負離子於雙電層吸附聚集與擴散。',
    en: 'Toggle state to observe ion assembly and dispersion across the double layers.',
  },
  {
    zh: '調整極角 θ 或快切基底態以檢視 |ψ⟩ 拉莫進動。',
    en: 'Adjust polar angle θ or select basis states to inspect |ψ⟩ precession.',
  },
];

/** 講堂純 3D 互動研究展廳：單一整合介面取代重複的 2D 藍圖卡片，完整保留說明、關鍵詞快篩與論文連結 */
function ThreePhysicsStageShellComponent({
  domainStats,
  otherDomainStat,
  researchItems,
  selectedIdx,
  onSelectIdx,
  activeDomainId,
  lang,
  isMobile,
  onFilterByDomain,
  onFilterByKeyword,
}: ThreePhysicsStageShellProps) {
  const reduceMotion = useReducedMotion() === true;
  const isZh = lang === 'zh';

  const safeIdx =
    domainStats.length > 0 ? Math.min(Math.max(selectedIdx, 0), domainStats.length - 1) : 0;
  const current = domainStats[safeIdx];

  const [isPlaying, setIsPlaying] = useState(!reduceMotion);
  const [resetSignal, setResetSignal] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);
  const [shouldMount3D, setShouldMount3D] = useState(false);
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // 五個領域各自專屬的互動物理參數
  const [showLatticeWireframe, setShowLatticeWireframe] = useState(true);
  const [ferroOrdered, setFerroOrdered] = useState(true);
  const [electrochromicBias, setElectrochromicBias] = useState(0.68);
  const [supercapCharging, setSupercapCharging] = useState(true);
  const [blochThetaDeg, setBlochThetaDeg] = useState(52);

  useEffect(() => {
    if (reduceMotion) {
      setIsPlaying(false);
    }
  }, [reduceMotion]);

  // 捲近 #research 才動態掛載 Three.js WebGL 畫布，避免首屏下載與編譯負擔
  useEffect(() => {
    if (shouldMount3D) return;
    const node = stageContainerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShouldMount3D(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldMount3D(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldMount3D]);

  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
      const total = domainStats.length;
      if (total === 0) return;
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % total;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + total) % total;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = total - 1;
      if (nextIdx === null) return;
      e.preventDefault();
      onSelectIdx(nextIdx);
      tabRefs.current[nextIdx]?.focus();
    },
    [domainStats.length, onSelectIdx],
  );

  const handleFallback = useCallback(() => {
    setWebglFailed(true);
  }, []);

  if (!current) return null;

  const { domain, count, citations } = current;
  const currentText = researchItems[safeIdx];
  const title = currentText?.title ?? (isZh ? domain.labelZh : domain.labelEn);
  const description = currentText?.desc ?? '';
  const tip = isZh ? SPECIMEN_TIPS[safeIdx]?.zh : SPECIMEN_TIPS[safeIdx]?.en;
  const plateCode = `0${safeIdx + 1} / 0${domainStats.length}`;
  const totalAllCount =
    domainStats.reduce((sum, s) => sum + s.count, 0) + (otherDomainStat?.count ?? 0);

  return (
    <div className="overflow-hidden rounded-[26px] border border-[#34594A] bg-[#13261F] shadow-[0_22px_54px_-26px_rgba(0,0,0,0.6)]">
      {/* 頂部五大研究領域銘牌切換列（平板採 6 欄跨格排列 3+2 滿版無空缺，支援方向鍵與 roving tabIndex） */}
      <div
        role="tablist"
        aria-label={isZh ? '切換五大研究領域 3D 標本' : 'Switch between five 3D research specimens'}
        className="grid grid-cols-2 gap-2 border-b border-[#2A4C3E] bg-[#10211A] p-3 sm:grid-cols-6 lg:grid-cols-5"
      >
        {domainStats.map((item, idx) => {
          const isSelectedTab = idx === safeIdx;
          const isFilteredDomain = activeDomainId === item.domain.id;
          const itemTitle =
            researchItems[idx]?.title ?? (isZh ? item.domain.labelZh : item.domain.labelEn);
          const spanClass =
            idx < 3
              ? 'sm:col-span-2 lg:col-span-1'
              : idx === 3
                ? 'sm:col-span-3 lg:col-span-1'
                : 'col-span-2 sm:col-span-3 lg:col-span-1';

          return (
            <button
              key={item.domain.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`research-tab-${idx}`}
              type="button"
              role="tab"
              aria-selected={isSelectedTab}
              aria-controls="research-stage-panel"
              tabIndex={isSelectedTab ? 0 : -1}
              onClick={() => onSelectIdx(idx)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`group flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3DF87] ${spanClass} ${
                isSelectedTab
                  ? 'border-[#F3DF87] bg-[#1D392E] text-[#F3DF87] shadow-[0_8px_20px_-12px_rgba(243,223,135,0.45)]'
                  : 'border-[#2B4B3E] bg-[#152820] text-[#D7E6DF] hover:border-[#F3DF87]/55 hover:bg-[#193228]'
              }`}
            >
              <span
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-editorial text-xs font-bold ${
                  item.domain.color === '#C88A2B' ? 'text-[#1A1205]' : 'text-white'
                }`}
                style={{ backgroundColor: item.domain.color }}
              >
                {item.domain.roman}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold leading-tight">
                  {itemTitle}
                </span>
                <span
                  className={`mt-0.5 flex items-center gap-1.5 font-mono text-[11px] [font-variant-numeric:tabular-nums] ${
                    isSelectedTab ? 'text-[#D8E5DE]' : 'text-[#9FB8AC]'
                  }`}
                >
                  <span>
                    {item.count} {isZh ? '篇' : 'pubs'}
                  </span>
                  {isFilteredDomain ? (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[#F3DF87]"
                      title={isZh ? '目前著作清單篩選中' : 'Active publication filter'}
                    />
                  ) : null}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* 主展台：左 7 欄放大版純 3D 畫布，右 5 欄完整領域說明、物理控制與關鍵詞快篩 */}
      <div
        id="research-stage-panel"
        role="tabpanel"
        aria-labelledby={`research-tab-${safeIdx}`}
        className="grid grid-cols-1 lg:grid-cols-12"
      >
        <div
          ref={stageContainerRef}
          className="relative h-[340px] w-full overflow-hidden border-b border-[#2A4C3E] bg-[#102019] sm:h-[400px] lg:col-span-7 lg:h-[460px] lg:border-b-0 lg:border-r"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 42%, rgba(127,179,213,0.12), transparent 62%), radial-gradient(circle at 80% 18%, rgba(243,223,135,0.08), transparent 55%)',
          }}
        >
          {webglFailed ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="scale-125">
                <ResearchPhysicsGlyph
                  index={safeIdx}
                  isActive
                  variant="blueprint"
                  chalkAccent={domain.chalkColor}
                />
              </div>
              <p className="mt-2 font-mono text-xs text-[#BFD3C8]">
                {isZh
                  ? '目前裝置不支援 WebGL，已切換備援藍圖檢視。'
                  : 'WebGL is unavailable on this device. Showing fallback blueprint.'}
              </p>
            </div>
          ) : shouldMount3D ? (
            <ThreePhysicsStage
              domainIndex={safeIdx}
              electrochromicBias={electrochromicBias}
              ferroOrdered={ferroOrdered}
              supercapCharging={supercapCharging}
              blochThetaDeg={blochThetaDeg}
              showLatticeWireframe={showLatticeWireframe}
              isPlaying={isPlaying}
              resetSignal={resetSignal}
              isMobile={isMobile}
              reduceMotion={reduceMotion}
              onWebGLFallback={handleFallback}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="scale-125 opacity-85">
                <ResearchPhysicsGlyph
                  index={safeIdx}
                  isActive
                  variant="blueprint"
                  chalkAccent={domain.chalkColor}
                />
              </div>
              <p className="mt-2 font-mono text-xs text-[#A7C4B8]">
                {isZh ? '捲近後自動啟動 3D 標本…' : 'Interactive 3D specimen loads on scroll…'}
              </p>
            </div>
          )}

          {/* 左上角標本編號籤（移除 WebGL 引擎術語標籤） */}
          <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2">
            <span className="rounded-full border border-[#F3DF87]/35 bg-[#152820]/85 px-3 py-1 font-mono text-xs font-medium tracking-wider text-[#F3DF87] backdrop-blur-sm">
              3D SPECIMEN · {plateCode}
            </span>
          </div>

          {/* 左下角拖曳操作提示 */}
          {!webglFailed && shouldMount3D ? (
            <div className="pointer-events-none absolute bottom-4 left-4 max-w-[65%] rounded-full border border-[#34594A] bg-[#152820]/80 px-3 py-1 font-mono text-[11px] text-[#BFD3C8] backdrop-blur-sm">
              {isZh ? '拖曳或方向鍵旋轉 · 雙擊重設' : 'Drag or arrow keys · Double-click reset'}
            </div>
          ) : null}

          {/* 右下角播放暫停與重設視角鈕 */}
          {!webglFailed && shouldMount3D ? (
            <div className="absolute bottom-4 right-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                aria-label={
                  isPlaying
                    ? isZh
                      ? '暫停 3D 物理動畫'
                      : 'Pause 3D simulation'
                    : isZh
                      ? '播放 3D 物理動畫'
                      : 'Play 3D simulation'
                }
                aria-pressed={isPlaying}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#3B6251] bg-[#152820]/90 text-[#F4F1EA] backdrop-blur-sm transition-colors hover:border-[#F3DF87] hover:text-[#F3DF87] sm:h-9 sm:w-9"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" aria-hidden />
                ) : (
                  <Play className="h-4 w-4" aria-hidden />
                )}
              </button>
              <button
                type="button"
                onClick={() => setResetSignal((prev) => prev + 1)}
                aria-label={isZh ? '重設 3D 視角' : 'Reset 3D camera'}
                title={isZh ? '重設視角' : 'Reset view'}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#3B6251] bg-[#152820]/90 text-[#F4F1EA] backdrop-blur-sm transition-colors hover:border-[#F3DF87] hover:text-[#F3DF87] sm:h-9 sm:w-9"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ) : null}
        </div>

        {/* 右 5 欄：領域標題、完整說明、專屬物理參數控制、關鍵詞快篩與論文連結 */}
        <div className="flex flex-col justify-between gap-5 p-6 text-[#F4F1EA] sm:p-7 lg:col-span-5">
          <div className="space-y-4">
            <div>
              <h3 className="font-editorial text-2xl font-semibold leading-snug text-[#F4F1EA] sm:text-[1.75rem]">
                {title}
              </h3>
              <div
                className="mt-2.5 inline-flex max-w-full items-center rounded-xl border border-[#2F5243] bg-[#1B3329] px-3.5 py-1.5 font-mono text-xs leading-snug sm:text-[13px]"
                style={{ color: domain.chalkColor }}
              >
                {domain.formulaTag}
              </div>
              {description ? (
                <p className="mt-3 text-[15px] leading-relaxed text-[#D0E0D8]">
                  {description}
                </p>
              ) : null}
            </div>

            {/* 專屬物理參數互動控制項 */}
            <div className="space-y-2.5 rounded-2xl border border-[#2C4E3F] bg-[#162C23] p-4">
              {safeIdx === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-medium text-[#E6ECE8]">
                    {isZh ? '[001] 晶面稜線顯示' : '[001] Facet Wireframe'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showLatticeWireframe}
                    onClick={() => setShowLatticeWireframe((prev) => !prev)}
                    className={`rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-colors ${
                      showLatticeWireframe
                        ? 'bg-[#F3DF87] text-[#152820]'
                        : 'border border-[#3B6251] bg-[#1B3329] text-[#BFD3C8]'
                    }`}
                  >
                    {showLatticeWireframe
                      ? isZh
                        ? '開啟'
                        : 'Visible'
                      : isZh
                        ? '隱藏'
                        : 'Hidden'}
                  </button>
                </div>
              ) : null}

              {safeIdx === 1 ? (
                <div className="space-y-2.5">
                  <div className="text-sm font-medium text-[#E6ECE8]">
                    {isZh ? '磁序相態切換' : 'Magnetic Phase'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFerroOrdered(true)}
                      aria-pressed={ferroOrdered}
                      className={`rounded-full px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                        ferroOrdered
                          ? 'bg-[#F3DF87] text-[#152820]'
                          : 'border border-[#3B6251] bg-[#1B3329] text-[#BFD3C8] hover:border-[#F3DF87]/60'
                      }`}
                    >
                      {isZh ? 'T < Tc 鐵磁有序' : 'T < Tc Ordered'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFerroOrdered(false)}
                      aria-pressed={!ferroOrdered}
                      className={`rounded-full px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                        !ferroOrdered
                          ? 'bg-[#E88D84] text-[#1A1205]'
                          : 'border border-[#3B6251] bg-[#1B3329] text-[#BFD3C8] hover:border-[#E88D84]/60'
                      }`}
                    >
                      {isZh ? 'T > Tc 熱擾動' : 'T > Tc Thermal'}
                    </button>
                  </div>
                </div>
              ) : null}

              {safeIdx === 2 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="ec-bias-slider" className="font-medium text-[#E6ECE8]">
                      {isZh ? '外加偏壓著色程度' : 'Electrochromic Bias'}
                    </label>
                    <span className="font-mono text-xs text-[#F3DF87] [font-variant-numeric:tabular-nums]">
                      {Math.round(electrochromicBias * 100)}%
                    </span>
                  </div>
                  <input
                    id="ec-bias-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(electrochromicBias * 100)}
                    onChange={(e) => setElectrochromicBias(Number(e.target.value) / 100)}
                    className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#2A4C3E] accent-[#F3DF87]"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-[#A7C4B8]">
                    <span>{isZh ? '透明態 WO₃' : 'Bleached WO₃'}</span>
                    <span>{isZh ? '深藍態 LiₓWO₃' : 'Colored LiₓWO₃'}</span>
                  </div>
                </div>
              ) : null}

              {safeIdx === 3 ? (
                <div className="space-y-2.5">
                  <div className="text-sm font-medium text-[#E6ECE8]">
                    {isZh ? '充放電雙電層模擬' : 'Double-Layer State'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSupercapCharging(true)}
                      aria-pressed={supercapCharging}
                      className={`rounded-full px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                        supercapCharging
                          ? 'bg-[#F3DF87] text-[#152820]'
                          : 'border border-[#3B6251] bg-[#1B3329] text-[#BFD3C8] hover:border-[#F3DF87]/60'
                      }`}
                    >
                      {isZh ? '充電吸附' : 'Charged'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSupercapCharging(false)}
                      aria-pressed={!supercapCharging}
                      className={`rounded-full px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                        !supercapCharging
                          ? 'bg-[#8ED1C6] text-[#122620]'
                          : 'border border-[#3B6251] bg-[#1B3329] text-[#BFD3C8] hover:border-[#8ED1C6]/60'
                      }`}
                    >
                      {isZh ? '放電擴散' : 'Discharged'}
                    </button>
                  </div>
                </div>
              ) : null}

              {safeIdx === 4 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="bloch-theta-slider" className="font-medium text-[#E6ECE8]">
                      {isZh ? '極角 θ 狀態控制' : 'Polar Angle θ'}
                    </label>
                    <span className="font-mono text-xs text-[#F3DF87] [font-variant-numeric:tabular-nums]">
                      {blochThetaDeg}°
                    </span>
                  </div>
                  <input
                    id="bloch-theta-slider"
                    type="range"
                    min={0}
                    max={180}
                    value={blochThetaDeg}
                    onChange={(e) => setBlochThetaDeg(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#2A4C3E] accent-[#F3DF87]"
                  />
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: '|0⟩', deg: 0 },
                      { label: '|+⟩', deg: 90 },
                      { label: '|1⟩', deg: 180 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setBlochThetaDeg(preset.deg)}
                        className={`rounded-full px-3 py-1 font-mono text-xs font-semibold transition-colors ${
                          blochThetaDeg === preset.deg
                            ? 'bg-[#F3DF87] text-[#152820]'
                            : 'border border-[#3B6251] bg-[#1B3329] text-[#D7E6DF] hover:border-[#F3DF87]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {tip ? (
                <p className="text-xs leading-relaxed text-[#A7C4B8]">{tip}</p>
              ) : null}
            </div>

            {/* 可點擊材料關鍵詞快篩膠囊（完整保留原五張卡片之關鍵詞篩選功能） */}
            <div>
              <div className="mb-2 text-xs font-medium text-[#A7C4B8]">
                {isZh ? '核心關鍵詞快篩論文' : 'Filter papers by keyword'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {domain.keywords.map((kw) => (
                  <button
                    key={kw.label}
                    type="button"
                    onClick={() => onFilterByKeyword(kw.query)}
                    className="rounded-full border border-[#34594A] bg-[#1B3329] px-3 py-1 font-mono text-xs text-[#D7E6DF] transition-colors hover:border-[#F3DF87] hover:text-[#F3DF87]"
                  >
                    {kw.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 底部領域論文統計與篩選按鈕 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#28473A] pt-4">
            <span className="rounded-full bg-[#1B3329] px-3 py-1 font-mono text-xs text-[#BFD3C8] [font-variant-numeric:tabular-nums]">
              {count} {isZh ? '篇著作' : 'pubs'} · {citations.toLocaleString('en-US')}{' '}
              {isZh ? '次引用' : 'citations'}
            </span>
            <button
              type="button"
              onClick={() => onFilterByDomain(domain.id)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#F3DF87] px-4 py-2 text-xs font-semibold text-[#152820] transition-colors hover:bg-[#F7E9A6]"
            >
              {isZh ? '篩選本領域論文' : 'Filter domain papers'}
              <ArrowDown className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      {/* 第六類「光電催化與薄膜」合計對帳分流列（消除 5 領域與首頁 6 領域總篇數落差） */}
      {otherDomainStat && otherDomainStat.count > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2A4C3E] bg-[#10211A] px-5 py-3 text-xs text-[#BFD3C8] sm:px-6 sm:text-sm">
          <span>
            {isZh
              ? `另含「${otherDomainStat.domain.labelZh}」${otherDomainStat.count} 篇，全站合計 ${totalAllCount} 篇`
              : `Plus ${otherDomainStat.count} works in ${otherDomainStat.domain.labelEn} (${totalAllCount} total)`}
          </span>
          <button
            type="button"
            onClick={() => onFilterByDomain(otherDomainStat.domain.id)}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#3B6251] bg-[#152820] px-3.5 py-1.5 font-medium text-[#E6ECE8] transition-colors hover:border-[#F3DF87] hover:text-[#F3DF87]"
          >
            {isZh ? '查看此類論文 ↓' : 'Filter ↓'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export const ThreePhysicsStageShell = memo(ThreePhysicsStageShellComponent);
