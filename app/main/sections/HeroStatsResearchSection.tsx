'use client';

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGroup, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  ZoomIn,
} from 'lucide-react';
import {
  EDITORIAL_EASE,
  MaskedTextReveal,
  RollingNumber,
} from '@/app/components/EditorialMotion';
import { DomainDonutChart } from '@/app/components/DomainDonutChart';
import { ChalkboardFallbackGraphic } from '@/app/components/ChalkboardFallbackGraphic';
import { ChalkboardGallerySection } from '@/app/components/ChalkboardGallerySection';
import { ThreePhysicsStageShell } from '@/app/components/ThreePhysicsStageShell';
import { OpticalLatticeBackground } from '@/app/components/OpticalLatticeBackground';
import { MagneticWrapper } from '@/app/components/InteractiveMotion';
import {
  FigureLightboxModal,
  type FigureLightboxPayload,
} from '@/app/components/FigureLightboxModal';
import type { Publication } from '@/lib/publications';
import type { ChalkboardItem } from '@/lib/chalkboards';
import { computeDonutDomainStats, RESEARCH_DOMAINS } from '@/lib/researchDomains';
import { getPreferredScrollBehavior } from '@/lib/clientUtils';
import { useRenderProfiler } from './useRenderProfiler';
import { uiTokens } from './uiTokens';

type HeroText = {
  role: string;
  title1: string;
  title2: string;
  title3: string;
  title4: string;
  desc: string;
  cta: string;
};

type StatsText = {
  pubs: string;
  citations: string;
  hIndex: string;
  hIndexValue: string;
  scopusNote: string;
};

type ResearchItem = {
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
};

type ResearchText = {
  title: string;
  subtitle: string;
  desc: string;
  items: ResearchItem[];
};

type HeroStatsResearchSectionProps = {
  heroText: HeroText;
  statsText: StatsText;
  researchText: ResearchText;
  lang: 'en' | 'zh';
  isMobile?: boolean;
  totalPubs: number | string;
  totalCitations: number | string;
  hIndexValue?: number | string;
  allPublications: Publication[];
  chalkboards: ChalkboardItem[];
  activeDomainId: string | null;
  onFilterByDomain: (domainId: string) => void;
  onFilterByKeyword: (keyword: string) => void;
};

function HeroStatsResearchSectionComponent({
  heroText,
  statsText,
  researchText,
  lang,
  isMobile = false,
  totalPubs,
  totalCitations,
  hIndexValue,
  allPublications,
  chalkboards,
  activeDomainId,
  onFilterByDomain,
  onFilterByKeyword,
}: HeroStatsResearchSectionProps) {
  useRenderProfiler('HeroStatsResearchSection');
  const reduceMotion = useReducedMotion();
  const isZh = lang === 'zh';

  const heroChalkboards = useMemo(() => {
    const featured = chalkboards.filter((c) => c.featuredInHero);
    return featured.length > 0 ? featured : chalkboards;
  }, [chalkboards]);

  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [selectedStageIdx, setSelectedStageIdx] = useState(0);
  const [failedHeroIds, setFailedHeroIds] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<FigureLightboxPayload | null>(null);
  const heroBoardImgRef = useRef<HTMLImageElement>(null);
  const chalkBeamRef = useRef<HTMLDivElement>(null);
  const hallSectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress: hallScroll } = useScroll({
    target: hallSectionRef,
    offset: ['start end', 'end start'],
  });
  const hallParallaxY = useTransform(hallScroll, [0, 1], [-18, 18]);

  const safeSlideIdx = heroChalkboards.length > 0 ? heroSlideIdx % heroChalkboards.length : 0;
  const activeHeroBoard = heroChalkboards[safeSlideIdx];
  const activeHeroFailKey = activeHeroBoard
    ? `${activeHeroBoard.id}:${activeHeroBoard.imageUrl}`
    : '';
  const heroBoardImgFailed = activeHeroBoard ? Boolean(failedHeroIds[activeHeroFailKey]) : true;

  // 若圖片於 SSR 水合前已載入失敗，掛載時補檢 naturalWidth === 0 立即切換向量黑板備援
  useEffect(() => {
    const img = heroBoardImgRef.current;
    if (img && img.complete && img.naturalWidth === 0 && activeHeroFailKey) {
      setFailedHeroIds((prev) => (prev[activeHeroFailKey] ? prev : { ...prev, [activeHeroFailKey]: true }));
    }
  }, [activeHeroFailKey]);

  const displayHIndex = hIndexValue ?? statsText.hIndexValue;

  // 動態計算六大互斥領域篇數與引用數（前五類進 3D 展廳，第六類作為合計對帳分流入口）
  const allDonutStats = useMemo(() => computeDonutDomainStats(allPublications), [allPublications]);
  const domainStats = useMemo(
    () => allDonutStats.slice(0, RESEARCH_DOMAINS.length),
    [allDonutStats],
  );
  const otherDomainStat = allDonutStats[RESEARCH_DOMAINS.length];
  const hasChalkboardGallery = chalkboards.length >= 2;
  const landmarkPaper = useMemo(() => {
    if (allPublications.length === 0) return null;
    return [...allPublications].sort((a, b) => b.citations - a.citations)[0] ?? null;
  }, [allPublications]);
  const { yearRangeLabel, careerSpanYears } = useMemo(() => {
    const validYears = allPublications
      .map((p) => p.year)
      .filter((y) => Number.isFinite(y) && y >= 1900 && y <= 2100);
    if (validYears.length === 0) {
      return { yearRangeLabel: '1993–2027', careerSpanYears: '34+' };
    }
    const minY = Math.min(...validYears);
    const maxY = Math.max(...validYears);
    return {
      yearRangeLabel: `${minY}–${maxY}`,
      careerSpanYears: `${Math.max(1, maxY - minY)}+`,
    };
  }, [allPublications]);
  const landmarkSharePct = useMemo(() => {
    if (!landmarkPaper) return null;
    const numTotal =
      typeof totalCitations === 'number'
        ? totalCitations
        : Number(String(totalCitations).replace(/,/g, ''));
    if (!Number.isFinite(numTotal) || numTotal <= 0) return null;
    return Math.round((landmarkPaper.citations / numTotal) * 100);
  }, [landmarkPaper, totalCitations]);
  const activeStageDomain = domainStats[selectedStageIdx]?.domain ?? domainStats[0]?.domain;

  const handleChalkMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (reduceMotion || !chalkBeamRef.current) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = Math.round(((e.clientX - rect.left) / rect.width) * 100);
      const py = Math.round(((e.clientY - rect.top) / rect.height) * 100);
      chalkBeamRef.current.style.setProperty('--cx', `${px}%`);
      chalkBeamRef.current.style.setProperty('--cy', `${py}%`);
      chalkBeamRef.current.style.opacity = '1';
    },
    [reduceMotion],
  );

  const handleChalkLeave = useCallback(() => {
    if (chalkBeamRef.current) {
      chalkBeamRef.current.style.opacity = '0';
    }
  }, []);

  const handleRibbonDomainClick = useCallback((idx: number) => {
    setSelectedStageIdx(idx);
    const target = document.getElementById('physics-stage') ?? document.getElementById('research');
    if (target) {
      target.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: 'start' });
    }
  }, []);

  const handleRibbonCertClick = useCallback(() => {
    const target = document.getElementById('scholarly-certificates');
    if (target) {
      target.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: 'start' });
    }
  }, []);

  const scrollToSection = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: 'start' });
      window.history.replaceState(null, '', `#${id}`);
    },
    [],
  );

  const closeLightbox = useCallback(() => setLightbox(null), []);

  const openHeroLightbox = useCallback(() => {
    if (!activeHeroBoard || heroBoardImgFailed) return;
    setLightbox({
      layoutId: `hero-board-${activeHeroBoard.id}`,
      src: activeHeroBoard.imageUrl,
      alt: isZh ? activeHeroBoard.titleZh : activeHeroBoard.titleEn,
      title: isZh ? activeHeroBoard.titleZh : activeHeroBoard.titleEn,
      journal: activeHeroBoard.formulaNote || activeHeroBoard.courseOrTopic || 'Chalkboard Derivation',
      year: activeHeroBoard.year ? Number(activeHeroBoard.year) || undefined : undefined,
    });
  }, [activeHeroBoard, heroBoardImgFailed, isZh]);

  const institutionLine = isZh
    ? '佛光大學副校長暨講座教授 · 國立東華大學特聘教授'
    : 'Vice President & Chair Professor, Fo Guang University · Distinguished Professor, NDHU';
  const heroPrimaryName = isZh ? '馬遠榮' : 'Prof. Yuan-Ron Ma';
  const heroLabHeadline = isZh
    ? '先進材料與量子元件實驗室'
    : 'Advanced Materials & Quantum Devices Lab';

  return (
    <LayoutGroup id="hero-chalkboard-gallery">
      {/* BAND 01 · 石灰岩等高線紙底 — 互動六角晶格光場 ＋ 專書扉頁 ＋ 方程跑馬燈 */}
      <section
        id="top"
        className="atlas-contour-bg relative overflow-x-clip pb-14 pt-28 md:pb-20 md:pt-32"
      >
        <OpticalLatticeBackground isMobile={isMobile} />

        <div className="relative z-10 mx-auto max-w-6xl px-6">
          {/* 上層 12 欄不對稱主扉頁：左 6 欄名銜、操作與四欄指標帳本，右 6 欄光影黑板圖版 */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
            <div className="relative flex flex-col justify-between lg:col-span-6">
              {/* 海報級極淡襯底姓名浮水印，拉開前後景深 */}
              <span
                aria-hidden="true"
                className="font-editorial pointer-events-none absolute -left-1 -top-7 z-0 select-none whitespace-nowrap text-5xl font-bold tracking-[0.06em] text-[var(--app-ink)]/[0.045] dark:text-[var(--app-ink)]/[0.065] sm:text-6xl lg:text-[4.65rem]"
              >
                YUAN-RON MA
              </span>

              <div className="relative z-10">
                <h1 className="font-editorial text-[var(--app-ink)]">
                  <MaskedTextReveal
                    delay={0.06}
                    duration={0.55}
                    innerClassName="text-4xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-5xl lg:text-[3.35rem]"
                  >
                    {heroPrimaryName}
                  </MaskedTextReveal>
                  <span className="mt-2 block text-lg font-normal text-[var(--app-muted)] sm:text-xl">
                    {heroLabHeadline}
                  </span>
                </h1>

                <motion.p
                  initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.45, delay: 0.1, ease: EDITORIAL_EASE }}
                  className="mt-3 text-sm font-medium text-[var(--app-muted)] sm:text-base"
                >
                  {institutionLine}
                </motion.p>

                <motion.p
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.5, delay: 0.15, ease: EDITORIAL_EASE }}
                  className="mt-4 max-w-[36rem] text-pretty text-base leading-[1.82] text-[var(--app-body)] md:text-[1.03rem]"
                >
                  {heroText.desc}
                </motion.p>

                {/* 2026 官方排名驗證整合單列 */}
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.45, delay: 0.2, ease: EDITORIAL_EASE }}
                  className="mt-4"
                >
                  <a
                    href="#scholarly-certificates"
                    onClick={(e) => scrollToSection(e, 'scholarly-certificates')}
                    className="inline-flex items-start gap-2 text-xs font-medium leading-relaxed text-[#7A4B08] underline decoration-[#C88A2B]/40 underline-offset-4 transition-colors hover:text-[var(--app-ink)] hover:decoration-[var(--app-ink)] dark:text-[#F3DF87] dark:decoration-[#F3DF87]/35 sm:items-center sm:text-sm"
                  >
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C88A2B] dark:text-[#F3DF87] sm:mt-0" aria-hidden />
                    <span>
                      {isZh
                        ? 'Scholarly Index 2026 · 材料科學全球前 1% · 過渡金屬氧化物奈米材料台灣第 1、全球 #145'
                        : 'Scholarly Index 2026 · World Top 1% Materials Science · Transition Metal Oxide Nanomaterials TW #1, World #145'}
                    </span>
                  </a>
                </motion.div>

                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.5, delay: 0.22, ease: EDITORIAL_EASE }}
                  className="mt-6 flex flex-wrap items-center gap-3"
                >
                  <MagneticWrapper strength={5}>
                    <a
                      href="#publications"
                      onClick={(e) => scrollToSection(e, 'publications')}
                      className={`${uiTokens.buttonPrimary} inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-base`}
                    >
                      {heroText.cta}
                      <ArrowDown className="h-4 w-4" aria-hidden />
                    </a>
                  </MagneticWrapper>
                  <a
                    href={hasChalkboardGallery ? '#chalkboards' : '#research'}
                    onClick={(e) =>
                      scrollToSection(e, hasChalkboardGallery ? 'chalkboards' : 'research')
                    }
                    className={`${uiTokens.buttonOutline} inline-flex min-h-[44px] items-center px-5 py-2.5 text-base`}
                  >
                    {hasChalkboardGallery
                      ? isZh
                        ? '黑板手稿藝廊'
                        : 'Chalkboard Gallery'
                      : isZh
                        ? '3D 研究展廳'
                        : '3D Research Hall'}
                  </a>
                </motion.div>
              </div>

              {/* 跨全裝置首屏核心四指標細線帳本（新增真實統計之研究年資跨度） */}
              <div className="relative z-10 mt-8 grid grid-cols-2 border-y border-[var(--app-rule)]/75 sm:grid-cols-4">
                {[
                  { label: statsText.pubs, value: totalPubs },
                  { label: statsText.citations, value: totalCitations },
                  { label: statsText.hIndex, value: displayHIndex },
                  {
                    label: isZh ? '年研究歷程' : 'Years Active',
                    value: careerSpanYears,
                    title: yearRangeLabel,
                  },
                ].map((stat, i) => (
                  <div
                    key={stat.label}
                    title={stat.title}
                    className={`group/kpi relative px-3 py-4 transition-colors hover:bg-[var(--app-surface-card)]/45 ${
                      i < 2 ? 'border-b border-[var(--app-rule)]/50 sm:border-b-0' : ''
                    } ${i % 2 === 1 ? 'border-l border-[var(--app-rule)]/50' : ''} ${
                      i === 2 ? 'sm:border-l sm:border-[var(--app-rule)]/50' : ''
                    } ${i === 0 ? 'sm:pl-0' : ''} ${i === 3 ? 'sm:pr-0' : ''}`}
                  >
                    <div className="font-editorial text-2xl font-semibold text-[var(--app-ink)] sm:text-[1.75rem] [font-variant-numeric:tabular-nums]">
                      <RollingNumber
                        value={stat.value}
                        delay={0.22 + i * 0.05}
                        duration={0.8}
                      />
                    </div>
                    <div className="mt-1 text-xs text-[var(--app-muted)] sm:text-[13px]">
                      {stat.label}
                    </div>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[var(--app-accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/kpi:scale-x-100"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* 右 6 欄：馬副校長真實黑板推導畫廊框（附游標跟隨暖光投射效果） */}
            <div
              onPointerMove={handleChalkMove}
              onPointerLeave={handleChalkLeave}
              className="group relative flex min-h-[340px] flex-col overflow-hidden rounded-2xl bg-[#1B3329] shadow-[0_24px_56px_-28px_rgba(20,38,30,0.34)] ring-1 ring-[#2C4B3E]/45 lg:col-span-6 lg:min-h-[430px]"
            >
              <div className="relative flex-1 overflow-hidden">
                {!activeHeroBoard || heroBoardImgFailed ? (
                  <ChalkboardFallbackGraphic showPortraitHint />
                ) : (
                  <button
                    type="button"
                    onClick={openHeroLightbox}
                    aria-label={
                      isZh
                        ? `放大檢視黑板手稿：${activeHeroBoard.titleZh}`
                        : `Enlarge chalkboard: ${activeHeroBoard.titleEn}`
                    }
                    className="block h-full w-full cursor-zoom-in text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F3DF87]"
                  >
                    <motion.div
                      key={activeHeroBoard.id}
                      layoutId={reduceMotion ? undefined : `hero-board-${activeHeroBoard.id}`}
                      className="h-full w-full"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        ref={heroBoardImgRef}
                        src={activeHeroBoard.imageUrl}
                        alt={isZh ? activeHeroBoard.titleZh : activeHeroBoard.titleEn}
                        width={1024}
                        height={768}
                        fetchPriority="high"
                        decoding="sync"
                        onError={() =>
                          setFailedHeroIds((prev) => ({
                            ...prev,
                            [activeHeroFailKey]: true,
                          }))
                        }
                        className="h-full w-full object-cover object-[76%_36%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.025]"
                      />
                    </motion.div>
                  </button>
                )}

                {/* 講堂投射燈游標暖光層（僅於滑鼠滑過時輕柔浮現） */}
                <div
                  ref={chalkBeamRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
                  style={{
                    background:
                      'radial-gradient(320px circle at var(--cx, 50%) var(--cy, 50%), rgba(243,223,135,0.18), transparent 70%)',
                  }}
                />

                {/* 若後台有多張首頁精選黑板照，左右切換鍵輕巧貼於兩側 */}
                {heroChalkboards.length > 1 ? (
                  <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 items-center justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHeroSlideIdx(
                          (prev) => (prev - 1 + heroChalkboards.length) % heroChalkboards.length,
                        );
                      }}
                      aria-label={isZh ? '上一張黑板手稿' : 'Previous chalkboard'}
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-[#F3DF87]/35 bg-[#152820]/85 text-[#F4F1EA] backdrop-blur-sm transition-colors hover:bg-[#F3DF87] hover:text-[#152820] sm:h-9 sm:w-9"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHeroSlideIdx((prev) => (prev + 1) % heroChalkboards.length);
                      }}
                      aria-label={isZh ? '下一張黑板手稿' : 'Next chalkboard'}
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-[#F3DF87]/35 bg-[#152820]/85 text-[#F4F1EA] backdrop-blur-sm transition-colors hover:bg-[#F3DF87] hover:text-[#152820] sm:h-9 sm:w-9"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                ) : null}
              </div>

              {/* 底部平齊檔案圖說條 */}
              <div className="flex items-center justify-between gap-4 border-t border-[#2E5243]/60 bg-[#152820] px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-mono text-[11px] font-medium tracking-[0.1em] text-[#BFD3C8]">
                      {isZh ? '講堂實景推導' : 'LIVE LECTURE'}
                    </span>
                    <span className="text-sm font-semibold leading-snug text-[#F4F1EA]">
                      {activeHeroBoard
                        ? isZh
                          ? activeHeroBoard.titleZh
                          : activeHeroBoard.titleEn
                        : heroPrimaryName}
                    </span>
                  </div>
                  {activeHeroBoard?.formulaNote ? (
                    <div className="mt-1 break-words font-mono text-xs leading-snug text-[#F3DF87]">
                      {activeHeroBoard.formulaNote}
                    </div>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {heroChalkboards.length > 1 ? (
                    <span className="font-mono text-xs text-[#BFD3C8] [font-variant-numeric:tabular-nums]">
                      {safeSlideIdx + 1}/{heroChalkboards.length}
                    </span>
                  ) : null}
                  {!heroBoardImgFailed ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openHeroLightbox();
                      }}
                      aria-label={isZh ? '全螢幕檢視黑板原圖' : 'View chalkboard in full screen'}
                      title={isZh ? '放大檢視原圖' : 'Enlarge plate'}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#3B6251]/80 bg-[#1B3329] text-[#F4F1EA] transition-colors hover:border-[#F3DF87] hover:bg-[#F3DF87] hover:text-[#152820] sm:h-8 sm:w-8"
                    >
                      <ZoomIn className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* 互動式物理方程式與研究領域捲動飾帶（懸停暫停，點擊直達對應 3D 標本或證書） */}
          <div className="equation-marquee mt-10 overflow-hidden border-y border-[var(--app-rule)]/70 bg-[var(--app-surface-card)]/45 py-3">
            <div className="animate-marquee flex w-max items-center">
              {[0, 1].map((dup) => (
                <div
                  key={dup}
                  aria-hidden={dup === 1 ? true : undefined}
                  className="flex shrink-0 items-center"
                >
                  {RESEARCH_DOMAINS.map((d, idx) => (
                    <React.Fragment key={`${dup}-${d.id}`}>
                      <button
                        type="button"
                        tabIndex={dup === 1 ? -1 : 0}
                        onClick={() => handleRibbonDomainClick(idx)}
                        className="inline-flex items-center gap-2 whitespace-nowrap px-4 py-0.5 text-xs transition-colors hover:text-[var(--app-accent)] sm:text-[13px]"
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: d.color }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-[var(--app-ink)]">
                          {isZh ? d.labelZh : d.labelEn}
                        </span>
                        <span className="font-mono text-xs text-[var(--app-muted)]">
                          {d.formulaTag}
                        </span>
                      </button>
                      <span aria-hidden="true" className="select-none px-1 text-[10px] text-[#C88A2B]/70">
                        ◆
                      </span>
                    </React.Fragment>
                  ))}
                  <button
                    type="button"
                    tabIndex={dup === 1 ? -1 : 0}
                    onClick={handleRibbonCertClick}
                    className="inline-flex items-center gap-2 whitespace-nowrap px-4 py-0.5 text-xs font-medium text-[#7A4B08] transition-colors hover:text-[var(--app-ink)] dark:text-[#F3DF87] sm:text-[13px]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#C88A2B] dark:text-[#F3DF87]" aria-hidden />
                    <span>
                      {isZh
                        ? 'Scholarly Index 2026 · 全球前 1% 頂尖學者 · 台灣第 1'
                        : 'Scholarly Index 2026 · World Top 1% · Taiwan #1'}
                    </span>
                  </button>
                  <span aria-hidden="true" className="select-none px-1 text-[10px] text-[#C88A2B]/70">
                    ◆
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 下層開放式編輯展頁（取消外框與硬直分隔牆，保留領域清單橫線與充裕留白） */}
          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.5, delay: 0.08, ease: EDITORIAL_EASE }}
              className="lg:col-span-7"
            >
              <div className="mb-5 flex items-baseline justify-between gap-2">
                <h2 className="font-editorial text-lg font-semibold text-[var(--app-ink)] sm:text-xl">
                  {isZh ? '研究領域產出分佈' : 'Research Domain Atlas'}
                </h2>
                <span className="font-mono text-xs text-[var(--app-muted)] [font-variant-numeric:tabular-nums]">
                  {yearRangeLabel}
                </span>
              </div>

              <DomainDonutChart
                publications={allPublications}
                lang={lang}
                activeDomainId={activeDomainId}
                onSelectDomain={onFilterByDomain}
                layout="horizontal"
              />
            </motion.div>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.5, delay: 0.14, ease: EDITORIAL_EASE }}
              className="flex flex-col justify-between border-t border-[var(--app-rule)]/65 pt-8 lg:col-span-5 lg:border-t-0 lg:pt-0"
            >
              <div>
                <div aria-hidden="true" className="mb-3 h-[2px] w-10 bg-[#C88A2B]" />
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-editorial text-lg font-semibold text-[var(--app-ink)] sm:text-xl">
                    {isZh ? '最高被引巔峰代表作' : 'Landmark Cited Work'}
                  </h3>
                  {landmarkPaper?.year ? (
                    <span className="font-mono text-xs font-semibold text-[#8A560B] dark:text-[#F3DF87] [font-variant-numeric:tabular-nums]">
                      {landmarkPaper.year}
                    </span>
                  ) : null}
                </div>

                {landmarkPaper ? (
                  <div className="mt-4">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-editorial text-4xl font-bold tracking-tight text-[var(--app-ink)] [font-variant-numeric:tabular-nums]">
                        {landmarkPaper.citations.toLocaleString('en-US')}
                      </span>
                      <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#8A560B] dark:text-[#F3DF87]">
                        {isZh ? '次引用' : 'CITATIONS'}
                      </span>
                      {landmarkSharePct !== null ? (
                        <span className="font-mono text-xs text-[var(--app-muted)] [font-variant-numeric:tabular-nums]">
                          {isZh
                            ? `· 佔全站引用 ${landmarkSharePct}%`
                            : `· ${landmarkSharePct}% of total`}
                        </span>
                      ) : null}
                    </div>

                    <h4 className="mt-3 font-sans text-base font-semibold leading-[1.48] text-[var(--app-ink)] sm:text-[1.03rem]">
                      {landmarkPaper.title}
                    </h4>

                    <p className="font-journal-italic mt-2 text-base text-[var(--app-accent)]">
                      {landmarkPaper.journal}
                    </p>

                    {landmarkPaper.authors ? (
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--app-muted)]">
                        {landmarkPaper.authors}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-6 text-sm text-[var(--app-muted)]">
                    {isZh ? '載入巔峰代表作中…' : 'Loading landmark metrics...'}
                  </div>
                )}
              </div>

              {landmarkPaper ? (
                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-[var(--app-rule)]/65 pt-4">
                  {landmarkPaper.doi ? (
                    <a
                      href={landmarkPaper.doi}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--app-ink)] px-4 py-2 text-sm font-medium text-[var(--app-bg)] transition-colors hover:bg-[#D99B32] hover:text-[#1A1205]"
                    >
                      {isZh ? '前往原文 DOI' : 'Read Landmark Paper'}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  ) : null}
                  <a
                    href="#publications"
                    onClick={(e) => scrollToSection(e, 'publications')}
                    className="inline-flex min-h-[40px] items-center text-sm font-medium text-[var(--app-body)] underline decoration-[var(--app-rule)] underline-offset-4 transition-colors hover:text-[var(--app-accent)] hover:decoration-[var(--app-accent)]"
                  >
                    {isZh ? `瀏覽完整 ${totalPubs} 篇著作 ↓` : 'Explore full bibliography ↓'}
                  </a>
                </div>
              ) : null}
            </motion.div>
          </div>
        </div>
      </section>

      {/* BAND 02 · 滿版講堂深墨綠黑板橫幅 (#1B3329) — 隨領域切換電致變色氛圍光 ＋ 捲動微視差幾何 */}
      <section
        ref={hallSectionRef}
        id={hasChalkboardGallery ? 'chalkboards' : 'research'}
        className="chalkboard-hall-bg relative scroll-mt-16 overflow-hidden border-y border-[#2C4E3F] py-20 text-[#F4F1EA] md:py-24"
      >
        {/* 隨選定領域平滑變化的電致變色氛圍光暈 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-all duration-700"
          style={{
            background: `radial-gradient(ellipse 55% 48% at 72% 48%, ${activeStageDomain?.chalkColor ?? '#F3DF87'}1F, transparent 70%)`,
          }}
        />

        {/* 極淡布洛赫球與晶軸幾何粉筆背景（隨捲動產生細微景深視差） */}
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 600 400"
          style={reduceMotion ? undefined : { y: hallParallaxY }}
          className="pointer-events-none absolute -right-24 top-6 h-[380px] w-[540px] opacity-[0.11] will-change-transform"
        >
          <circle cx="380" cy="200" r="150" fill="none" stroke="#F3DF87" strokeWidth="1" strokeDasharray="4 7" />
          <ellipse cx="380" cy="200" rx="150" ry="52" fill="none" stroke="#A7C4B8" strokeWidth="0.9" />
          <ellipse cx="380" cy="200" rx="68" ry="150" fill="none" stroke="#A7C4B8" strokeWidth="0.8" />
          <line x1="380" y1="24" x2="380" y2="376" stroke="#F3DF87" strokeWidth="0.7" />
          <line x1="205" y1="200" x2="555" y2="200" stroke="#A7C4B8" strokeWidth="0.7" />
        </motion.svg>

        <div className="relative z-10 mx-auto max-w-6xl px-6">
          {hasChalkboardGallery ? (
            <>
              <ChalkboardGallerySection
                chalkboards={chalkboards}
                lang={lang}
                onOpenLightbox={setLightbox}
              />

              {/* 柔和粉筆虛線分隔 */}
              <div
                aria-hidden="true"
                className="mb-14 h-px w-full border-b border-dashed border-[#3B6251]"
              />
            </>
          ) : null}

          {/* 五大研究領域純 3D 互動展廳（移除上方膠囊標籤，直接由權威襯線標題領銜） */}
          <div id={hasChalkboardGallery ? 'research' : undefined} className="scroll-mt-24">
            <div className="mb-8">
              <h2 className="font-editorial text-3xl font-semibold tracking-tight text-[#F4F1EA] sm:text-4xl">
                {lang === 'en'
                  ? `${researchText.title} ${researchText.subtitle}`
                  : `${researchText.title}${researchText.subtitle}`}
              </h2>
              <p className="mt-2 text-base text-[#C4D7CE]">
                {researchText.desc}
              </p>
            </div>

            <div id="physics-stage" className="scroll-mt-24">
              <ThreePhysicsStageShell
                domainStats={domainStats}
                otherDomainStat={otherDomainStat}
                researchItems={researchText.items}
                selectedIdx={selectedStageIdx}
                onSelectIdx={setSelectedStageIdx}
                activeDomainId={activeDomainId}
                lang={lang}
                isMobile={isMobile}
                onFilterByDomain={onFilterByDomain}
                onFilterByKeyword={onFilterByKeyword}
              />
            </div>
          </div>
        </div>
      </section>

      <FigureLightboxModal
        lightbox={lightbox}
        closeLabel={isZh ? '關閉預覽' : 'Close preview'}
        onClose={closeLightbox}
      />
    </LayoutGroup>
  );
}

export const HeroStatsResearchSection = memo(HeroStatsResearchSectionComponent);
