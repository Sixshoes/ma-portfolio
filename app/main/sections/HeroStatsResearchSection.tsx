'use client';

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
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
  const yearRangeLabel = useMemo(() => {
    const validYears = allPublications
      .map((p) => p.year)
      .filter((y) => Number.isFinite(y) && y >= 1900 && y <= 2100);
    if (validYears.length === 0) return '1993–2027';
    return `${Math.min(...validYears)}–${Math.max(...validYears)}`;
  }, [allPublications]);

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
      {/* BAND 01 · 石灰岩等高線紙底 — 不對稱學術專書扉頁（左排印與核心數據帳本 ＋ 右講堂黑板圖版） */}
      <section
        id="top"
        className="atlas-contour-bg relative pb-14 pt-28 md:pb-20 md:pt-32"
      >
        <div className="mx-auto max-w-6xl px-6">
          {/* 上層 12 欄不對稱主扉頁：左 6 欄名銜、操作與三欄指標帳本，右 6 欄無遮擋黑板圖版 */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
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
                  <a
                    href="#publications"
                    onClick={(e) => scrollToSection(e, 'publications')}
                    className={`${uiTokens.buttonPrimary} inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-base`}
                  >
                    {heroText.cta}
                    <ArrowDown className="h-4 w-4" aria-hidden />
                  </a>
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

              {/* 跨全裝置首屏核心三指標細線帳本（桌機與行動端統一顯示） */}
              <div className="mt-8 grid grid-cols-3 divide-x divide-[var(--app-rule)] border-y border-[var(--app-rule)] py-4">
                {[
                  { label: statsText.pubs, value: totalPubs },
                  { label: statsText.citations, value: totalCitations },
                  { label: statsText.hIndex, value: displayHIndex },
                ].map((stat, i) => (
                  <div key={stat.label} className="px-3 first:pl-0 last:pr-0">
                    <div className="font-editorial text-2xl font-semibold text-[var(--app-ink)] sm:text-3xl [font-variant-numeric:tabular-nums]">
                      <RollingNumber
                        value={stat.value}
                        delay={0.22 + i * 0.05}
                        duration={0.8}
                      />
                    </div>
                    <div className="mt-1 text-xs text-[var(--app-muted)] sm:text-[13px]">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 右 6 欄：馬副校長真實黑板推導圖版（零浮動徽章遮擋畫面，圖說與放大鈕整齊收入底條） */}
            <div className="plate-corners-chalk group flex min-h-[340px] flex-col border border-[#2C4B3E] bg-[#1B3329] lg:col-span-6 lg:min-h-[430px]">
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
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-[3px] border border-[#F3DF87]/35 bg-[#152820]/85 text-[#F4F1EA] backdrop-blur-sm transition-colors hover:bg-[#F3DF87] hover:text-[#152820] sm:h-9 sm:w-9"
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
                      className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-[3px] border border-[#F3DF87]/35 bg-[#152820]/85 text-[#F4F1EA] backdrop-blur-sm transition-colors hover:bg-[#F3DF87] hover:text-[#152820] sm:h-9 sm:w-9"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                ) : null}
              </div>

              {/* 底部平齊檔案圖說條 */}
              <div className="flex items-center justify-between gap-4 border-t border-[#2E5243] bg-[#152820] px-5 py-3.5">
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
                      className="flex h-10 w-10 items-center justify-center rounded-[3px] border border-[#3B6251] bg-[#1B3329] text-[#F4F1EA] transition-colors hover:border-[#F3DF87] hover:bg-[#F3DF87] hover:text-[#152820] sm:h-8 sm:w-8"
                    >
                      <ZoomIn className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* 下層滿寬細線編輯總帳（零浮動卡片：左 7 欄橫向環狀圖索引 ＋ 右 5 欄最高被引代表作） */}
          <div className="mt-10 grid grid-cols-1 border-y border-[var(--app-rule)] lg:grid-cols-12 lg:divide-x lg:divide-[var(--app-rule)]">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.5, delay: 0.08, ease: EDITORIAL_EASE }}
              className="py-7 lg:col-span-7 lg:pr-8"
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
              className="flex flex-col justify-between border-t border-[var(--app-rule)] py-7 lg:col-span-5 lg:border-t-0 lg:pl-8"
            >
              <div className="border-t-2 border-[#C88A2B] pt-4 lg:pt-3">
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
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-editorial text-4xl font-bold tracking-tight text-[var(--app-ink)] [font-variant-numeric:tabular-nums]">
                        {landmarkPaper.citations.toLocaleString('en-US')}
                      </span>
                      <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#8A560B] dark:text-[#F3DF87]">
                        {isZh ? '次引用' : 'CITATIONS'}
                      </span>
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
                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-[var(--app-rule)]/80 pt-4">
                  {landmarkPaper.doi ? (
                    <a
                      href={landmarkPaper.doi}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[4px] bg-[var(--app-ink)] px-4 py-2 text-sm font-medium text-[var(--app-bg)] transition-colors hover:bg-[#D99B32] hover:text-[#1A1205]"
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

      {/* BAND 02 · 滿版講堂深墨綠黑板橫幅 (#1B3329) — 僅於 ≥2 張手稿時顯示藝廊避免重複，否則直入 3D 展廳 */}
      <section
        id={hasChalkboardGallery ? 'chalkboards' : 'research'}
        className="chalkboard-hall-bg relative scroll-mt-16 border-y border-[#2C4E3F] py-20 text-[#F4F1EA] md:py-24"
      >
        <div className="mx-auto max-w-6xl px-6">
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
