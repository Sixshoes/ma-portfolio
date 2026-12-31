'use client';

import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { EDITORIAL_EASE, InkRule } from '@/app/components/EditorialMotion';
import { getPreferredScrollBehavior } from '@/lib/clientUtils';
import { useRenderProfiler } from './useRenderProfiler';
import { uiTokens } from './uiTokens';

type AboutText = {
  title: string;
  subtitle: string;
  rolesEduTab: string;
  leadership: string;
  leadershipDesc: string;
  roleLabel: string;
  roles: string[];
  eduLabel: string;
  edu: string[];
  adminLabel: string;
  admin: string[];
  serviceLabel: string;
  service: string[];
  awardsLabel: string;
  awards: string[];
};

type AboutSectionProps = {
  aboutText: AboutText;
  lang: 'en' | 'zh';
};

const TAB_IDS = ['roles', 'admin', 'service', 'awards'] as const;
type AboutTab = (typeof TAB_IDS)[number];

function splitTitleAndDate(text: string): { main: string; period: string | null } {
  const match = text.match(/(.*?)\s*\(([^)]+)\)$/);
  if (match) return { main: match[1].trim(), period: match[2].trim() };
  return { main: text.trim(), period: null };
}

function renderChronoRow(text: string, key: number) {
  const { main, period } = splitTitleAndDate(text);
  if (period) {
    return (
      <div
        key={key}
        className="group/cv relative flex flex-col gap-1 border-b border-[var(--app-rule)]/70 px-3 py-4 transition-colors duration-150 last:border-b-0 hover:bg-[var(--app-hover)]/55 sm:flex-row sm:items-baseline sm:gap-5"
      >
        <span className="font-mono text-sm leading-snug text-[var(--app-muted)] transition-colors duration-200 [font-variant-numeric:tabular-nums] group-hover/cv:text-[var(--app-accent)] sm:w-48 sm:shrink-0">
          {period}
        </span>
        <span className="flex-1 text-base leading-relaxed text-[var(--app-ink)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/cv:translate-x-0.5">
          {main}
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[var(--app-accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/cv:scale-x-100"
        />
      </div>
    );
  }
  return (
    <div
      key={key}
      className="group/cv relative border-b border-[var(--app-rule)]/70 px-3 py-4 text-base leading-relaxed text-[var(--app-ink)] transition-colors last:border-b-0 hover:bg-[var(--app-hover)]/55"
    >
      <span className="block transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/cv:translate-x-0.5">
        {main}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[var(--app-accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/cv:scale-x-100"
      />
    </div>
  );
}

const CAREER_MILESTONES: Array<{
  year: string;
  labelZh: string;
  labelEn: string;
  targetTab: AboutTab;
  accent?: boolean;
}> = [
  { year: '1988', labelZh: '淡江大學物理學士', labelEn: 'B.Sc., Tamkang Univ.', targetTab: 'roles' },
  { year: '1995', labelZh: '英國華威大學碩士', labelEn: 'M.Sc., Univ. of Warwick', targetTab: 'roles' },
  { year: '1998', labelZh: '英國諾丁翰大學博士', labelEn: 'Ph.D., Univ. of Nottingham', targetTab: 'roles' },
  { year: '1999', labelZh: '國立東華大學物理系', labelEn: 'Joined NDHU Physics', targetTab: 'admin' },
  { year: '2021', labelZh: '東華特聘教授暨副校長', labelEn: 'NDHU Dist. Prof. & VP', targetTab: 'admin', accent: true },
  { year: '2025', labelZh: '佛光大學副校長暨講座教授', labelEn: 'VP & Chair Prof., FGU', targetTab: 'roles', accent: true },
];

function AboutSectionComponent({ aboutText, lang }: AboutSectionProps) {
  useRenderProfiler('AboutSection');
  const reduceMotion = useReducedMotion();
  const [tab, setTab] = useState<AboutTab>('roles');
  const [aboutUrlHydrated, setAboutUrlHydrated] = useState(false);
  const [isExpandedAdmin, setIsExpandedAdmin] = useState(false);
  const [isExpandedService, setIsExpandedService] = useState(false);
  const [portraitStage, setPortraitStage] = useState<'hd' | 'avatar' | 'fallback'>('hd');
  const portraitImgRef = useRef<HTMLImageElement>(null);
  const panelWrapRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<AboutTab, HTMLButtonElement | null>>({
    roles: null,
    admin: null,
    service: null,
    awards: null,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const aboutParam = params.get('about');
    if (aboutParam && (TAB_IDS as readonly string[]).includes(aboutParam)) {
      setTab(aboutParam as AboutTab);
    }
    setAboutUrlHydrated(true);
  }, []);

  useEffect(() => {
    if (!aboutUrlHydrated) return;
    const params = new URLSearchParams(window.location.search);
    if (tab !== 'roles') params.set('about', tab);
    else params.delete('about');
    const nextQs = params.toString();
    const curQs = window.location.search.replace(/^\?/, '');
    if (nextQs !== curQs) {
      const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, [aboutUrlHydrated, tab]);

  useEffect(() => {
    const img = portraitImgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setPortraitStage((prev) => (prev === 'hd' ? 'avatar' : 'fallback'));
    }
  }, [portraitStage]);

  const handleMilestoneClick = useCallback((targetTab: AboutTab) => {
    setTab(targetTab);
    window.requestAnimationFrame(() => {
      panelWrapRef.current?.scrollIntoView({
        behavior: getPreferredScrollBehavior(),
        block: 'start',
      });
    });
  }, []);

  const handleViewAllAwards = useCallback(() => {
    setTab('awards');
    window.requestAnimationFrame(() => {
      panelWrapRef.current?.scrollIntoView({
        behavior: getPreferredScrollBehavior(),
        block: 'start',
      });
    });
  }, []);

  const isZh = lang === 'zh';
  const tablistLabel = isZh ? '學術履歷分類' : 'Resume categories';
  const featureHonors = aboutText.awards.slice(0, 2);
  const fellowshipHonors = aboutText.awards.slice(2, 6);

  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, currentId: AboutTab) => {
      const idx = TAB_IDS.indexOf(currentId);
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % TAB_IDS.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
        nextIdx = (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = TAB_IDS.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        const nextId = TAB_IDS[nextIdx];
        setTab(nextId);
        tabRefs.current[nextId]?.focus();
      }
    },
    [],
  );

  const tabs: { id: AboutTab; label: string; count: number }[] = [
    { id: 'roles', label: aboutText.rolesEduTab, count: aboutText.roles.length + aboutText.edu.length },
    { id: 'admin', label: aboutText.adminLabel, count: aboutText.admin.length },
    { id: 'service', label: aboutText.serviceLabel, count: aboutText.service.length },
    { id: 'awards', label: aboutText.awardsLabel, count: aboutText.awards.length },
  ];

  return (
    <section
      id="about"
      className="relative scroll-mt-16 overflow-hidden bg-[var(--app-bg-warm)] py-20 md:py-24"
    >
      {/* 極淡晶體對稱幾何紋樣，增添專書層次而不幹擾閱讀 */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 360"
        className="pointer-events-none absolute -right-24 top-10 h-[320px] w-[320px] text-[var(--app-ink)] opacity-[0.055] dark:opacity-[0.075]"
      >
        <circle cx="180" cy="180" r="140" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 6" />
        <polygon points="180,45 297,112 297,248 180,315 63,248 63,112" fill="none" stroke="currentColor" strokeWidth="1" />
        <polygon points="180,82 265,131 265,229 180,278 95,229 95,131" fill="none" stroke="currentColor" strokeWidth="0.8" />
        <circle cx="180" cy="180" r="46" fill="none" stroke="currentColor" strokeWidth="0.8" />
      </svg>

      <div className="relative z-10 mx-auto max-w-6xl px-6">
        <div className="relative pb-4">
          <span
            aria-hidden="true"
            className="font-editorial pointer-events-none absolute -left-1 -top-5 z-0 select-none whitespace-nowrap text-5xl font-bold tracking-[0.06em] text-[var(--app-ink)]/[0.045] dark:text-[var(--app-ink)]/[0.065] sm:text-6xl lg:text-[4.25rem]"
          >
            CURRICULUM VITAE
          </span>
          <h2 className={`${uiTokens.sectionTitle} relative z-10`}>
            {lang === 'en'
              ? `${aboutText.title} ${aboutText.subtitle}`
              : `${aboutText.title}${aboutText.subtitle}`}
          </h2>
        </div>
        <InkRule thick className="mb-8" />

        {/* 互動式 1988–2025 學術職涯軸線（點擊節點直達對應履歷分頁） */}
        <div className="relative mb-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[7px] hidden h-px bg-[var(--app-rule)] lg:block"
          />
          <div className="grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
            {CAREER_MILESTONES.map((m) => (
              <button
                key={m.year}
                type="button"
                onClick={() => handleMilestoneClick(m.targetTab)}
                className="group/ms relative flex flex-col items-start text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]"
              >
                <span
                  className={`relative z-10 mb-3 flex h-[15px] w-[15px] items-center justify-center rounded-full border transition-transform duration-300 group-hover/ms:scale-125 ${
                    m.accent
                      ? 'border-[#C88A2B] bg-[var(--app-bg-warm)]'
                      : 'border-[var(--app-accent)]/70 bg-[var(--app-bg-warm)]'
                  }`}
                >
                  <span
                    className={`h-[5px] w-[5px] rounded-full transition-colors ${
                      m.accent ? 'bg-[#C88A2B]' : 'bg-[var(--app-accent)]'
                    }`}
                  />
                </span>
                <span className="font-mono text-sm font-semibold text-[var(--app-ink)] transition-colors [font-variant-numeric:tabular-nums] group-hover/ms:text-[var(--app-accent)]">
                  {m.year}
                </span>
                <span className="mt-1 text-xs leading-snug text-[var(--app-muted)] transition-colors group-hover/ms:text-[var(--app-ink)] sm:text-[13px]">
                  {isZh ? m.labelZh : m.labelEn}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 不對稱榮譽策展：雙幅深墨綠重點展板 ＋ 四欄細線院士條列 */}
        {featureHonors.length > 0 ? (
          <div className="mb-14">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#8A560B] dark:text-[#F3DF87]">
                {isZh ? '重點國際榮譽與院士頭銜' : 'FEATURED HONORS & FELLOWSHIPS'}
              </span>
              <button
                type="button"
                onClick={handleViewAllAwards}
                className="text-sm font-medium text-[var(--app-accent)] underline-offset-4 hover:underline"
              >
                {isZh ? `查看全部 ${aboutText.awards.length} 項 →` : `View all ${aboutText.awards.length} →`}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {featureHonors.map((honor, idx) => {
                const { main, period } = splitTitleAndDate(honor);
                const glowColor = idx === 0 ? 'rgba(243,223,135,0.13)' : 'rgba(127,179,213,0.13)';
                return (
                  <motion.div
                    key={idx}
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.42,
                      delay: reduceMotion ? 0 : idx * 0.06,
                      ease: EDITORIAL_EASE,
                    }}
                    className="group/feat relative flex min-h-[172px] flex-col justify-start overflow-hidden rounded-2xl bg-[#16231E] p-6 text-[#F4F1EA] ring-1 ring-[#2C473C]/70 transition-colors duration-300 hover:ring-[#F3DF87]/55 sm:p-7"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-500 group-hover/feat:opacity-100"
                      style={{
                        background: `radial-gradient(ellipse 65% 70% at 92% 15%, ${glowColor}, transparent 70%)`,
                      }}
                    />
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 120 120"
                      className="pointer-events-none absolute -bottom-8 -right-8 h-32 w-32 text-[#F3DF87] opacity-[0.09] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/feat:rotate-12"
                    >
                      <circle cx="60" cy="60" r="46" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 5" />
                      <circle cx="60" cy="60" r="30" fill="none" stroke="currentColor" strokeWidth="0.9" />
                    </svg>

                    <div className="relative z-10 flex items-baseline justify-between gap-3">
                      <span className="font-editorial text-3xl font-semibold text-[#F3DF87] [font-variant-numeric:tabular-nums] sm:text-4xl">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {period ? (
                        <span className="font-mono text-xs font-medium tracking-[0.08em] text-[#A7C4B8] [font-variant-numeric:tabular-nums]">
                          {period}
                        </span>
                      ) : null}
                    </div>
                    <p className="font-editorial relative z-10 mt-6 text-xl font-medium leading-snug text-[#F4F1EA] sm:text-[1.32rem]">
                      {main}
                    </p>
                  </motion.div>
                );
              })}
            </div>

            {fellowshipHonors.length > 0 ? (
              <div className="group/honors mt-6 grid grid-cols-1 gap-x-7 border-t border-[var(--app-rule)]/75 sm:grid-cols-2 lg:grid-cols-4">
                {fellowshipHonors.map((honor, rawIdx) => {
                  const idx = rawIdx + 2;
                  const { main, period } = splitTitleAndDate(honor);
                  return (
                    <motion.div
                      key={idx}
                      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: '-40px' }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.36,
                        delay: reduceMotion ? 0 : rawIdx * 0.04,
                        ease: EDITORIAL_EASE,
                      }}
                      className="group/item relative flex flex-col justify-between gap-2.5 border-b border-[var(--app-rule)]/70 py-5 transition-opacity duration-300 group-hover/honors:opacity-55 hover:!opacity-100"
                    >
                      <div className="flex items-baseline justify-between gap-2 [font-variant-numeric:tabular-nums]">
                        <span className="font-editorial text-sm font-semibold text-[#8A560B] transition-colors group-hover/item:text-[#B47A1E] dark:text-[#F3DF87]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        {period ? (
                          <span className="font-mono text-xs text-[var(--app-muted)]">{period}</span>
                        ) : null}
                      </div>
                      <p className="text-[15px] font-medium leading-snug text-[var(--app-ink)]">
                        {main}
                      </p>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[#C88A2B] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/item:scale-x-100"
                      />
                    </motion.div>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
          {/* 左側黏性畫廊肖像與個人檔案欄 */}
          <div className="lg:sticky lg:top-24 lg:col-span-4">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start lg:flex-col">
              <div className="group/portrait relative h-48 w-48 shrink-0 sm:h-52 sm:w-52 lg:h-auto lg:w-full lg:max-w-[260px] lg:aspect-square">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 translate-x-2 translate-y-2 rounded-2xl border border-[#C88A2B]/45 bg-[#C88A2B]/10 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/portrait:translate-x-3 group-hover/portrait:translate-y-3"
                />
                <div className="relative z-10 h-full w-full overflow-hidden rounded-2xl border border-[var(--app-rule)]/70 bg-[var(--portrait-mat)]">
                  {portraitStage === 'fallback' ? (
                    <div className="font-editorial flex h-full w-full items-center justify-center text-3xl font-semibold text-[var(--app-muted)]">
                      YRM
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      ref={portraitImgRef}
                      src={portraitStage === 'hd' ? '/profile-portrait.webp' : '/profile-avatar.webp'}
                      alt={isZh ? '馬遠榮副校長肖像照' : 'Portrait of Prof. Yuan-Ron Ma'}
                      width={260}
                      height={260}
                      loading="lazy"
                      onError={() =>
                        setPortraitStage((prev) => (prev === 'hd' ? 'avatar' : 'fallback'))
                      }
                      className="h-full w-full object-cover object-top mix-blend-multiply contrast-[1.04] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/portrait:scale-[1.035] dark:brightness-[0.95]"
                    />
                  )}
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="font-editorial text-2xl font-semibold text-[var(--app-ink)]">
                  {isZh ? '馬遠榮 副校長' : 'Prof. Yuan-Ron Ma'}
                </h3>
                <p className="mt-1 text-sm text-[var(--app-muted)]">
                  {isZh ? '佛光大學 · 國立東華大學' : 'Fo Guang University · NDHU'}
                </p>
                <span className="mt-1.5 block font-mono text-xs text-[var(--app-accent)]">
                  {aboutText.leadership}
                </span>

                <p className="mt-4 text-base leading-[1.82] text-[var(--app-body)]">
                  {aboutText.leadershipDesc}
                </p>

                {/* 精要真實學術座標摘要 */}
                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--app-rule)]/65 pt-4 text-xs">
                  <div>
                    <div className="font-medium text-[var(--app-ink)]">
                      {isZh ? '英國諾丁翰大學' : 'Univ. of Nottingham'}
                    </div>
                    <div className="mt-0.5 text-[var(--app-muted)]">
                      {isZh ? '物理暨天文學博士' : 'Ph.D. Physics & Astronomy'}
                    </div>
                  </div>
                  <div>
                    <div className="font-medium text-[var(--app-ink)] [font-variant-numeric:tabular-nums]">
                      {isZh
                        ? `${aboutText.admin.length} 項行政職務`
                        : `${aboutText.admin.length} Admin Roles`}
                    </div>
                    <div className="mt-0.5 text-[var(--app-muted)] [font-variant-numeric:tabular-nums]">
                      {isZh
                        ? `${aboutText.awards.length} 項學術榮譽`
                        : `${aboutText.awards.length} Honors & Awards`}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <LayoutGroup id="about-tabs">
              <div
                role="tablist"
                aria-label={tablistLabel}
                aria-orientation="vertical"
                className="mt-6 divide-y divide-[var(--app-rule)]/65 border-y border-[var(--app-rule)]/70"
              >
                {tabs.map(({ id, label, count }) => {
                  const selected = tab === id;
                  return (
                    <button
                      key={id}
                      ref={(el) => {
                        tabRefs.current[id] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      id={`about-tab-${id}`}
                      aria-controls={`about-panel-${id}`}
                      onClick={() => setTab(id)}
                      onKeyDown={(e) => handleTabKeyDown(e, id)}
                      className={`relative flex w-full items-center justify-between rounded-sm px-3 py-3.5 text-left transition-colors ${
                        selected
                          ? 'bg-[var(--app-surface-card)]/65 font-semibold text-[var(--app-ink)]'
                          : 'text-[var(--app-muted)] hover:bg-[var(--app-surface-card)]/35 hover:text-[var(--app-ink)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 text-base">
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                            selected ? 'bg-[var(--app-accent)]' : 'bg-transparent'
                          }`}
                        />
                        <span>{label}</span>
                      </span>
                      <span className="font-mono text-xs text-[var(--app-muted)] [font-variant-numeric:tabular-nums]">
                        {String(count).padStart(2, '0')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>
          </div>

          {/* 右側開放式編年履歷總帳（直接排印於暖礦石底面，零外框卡片堆疊） */}
          <div ref={panelWrapRef} className="min-h-[18rem] scroll-mt-24 lg:col-span-8">
            <AnimatePresence mode="wait" initial={false}>
              {tab === 'roles' ? (
                <motion.div
                  key="panel-roles"
                  role="tabpanel"
                  tabIndex={0}
                  id="about-panel-roles"
                  aria-labelledby="about-tab-roles"
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18, ease: EDITORIAL_EASE }}
                  className="space-y-8"
                >
                  <div>
                    <h4 className="font-editorial border-t-2 border-[var(--app-ink)]/85 pb-2 pt-4 text-lg font-semibold text-[var(--app-ink)]">
                      {aboutText.roleLabel}
                    </h4>
                    <div className="border-t border-[var(--app-rule)]/70">
                      {aboutText.roles.map((role, idx) => renderChronoRow(role, idx))}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-editorial border-t-2 border-[var(--app-ink)]/85 pb-2 pt-4 text-lg font-semibold text-[var(--app-ink)]">
                      {aboutText.eduLabel}
                    </h4>
                    <div className="border-t border-[var(--app-rule)]/70">
                      {aboutText.edu.map((eduItem, idx) => renderChronoRow(eduItem, idx))}
                    </div>
                  </div>
                </motion.div>
              ) : null}

              {tab === 'admin' ? (
                <motion.div
                  key="panel-admin"
                  role="tabpanel"
                  tabIndex={0}
                  id="about-panel-admin"
                  aria-labelledby="about-tab-admin"
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18, ease: EDITORIAL_EASE }}
                >
                  <h4 className="font-editorial border-t-2 border-[var(--app-ink)]/85 pb-2 pt-4 text-lg font-semibold text-[var(--app-ink)]">
                    {aboutText.adminLabel}
                  </h4>
                  <div className="border-t border-[var(--app-rule)]/70">
                    {(isExpandedAdmin ? aboutText.admin : aboutText.admin.slice(0, 6)).map(
                      (item, idx) => renderChronoRow(item, idx),
                    )}
                  </div>
                  {aboutText.admin.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setIsExpandedAdmin(!isExpandedAdmin)}
                      className={`${uiTokens.buttonOutline} mt-5 px-6 py-2.5 text-sm`}
                    >
                      {isExpandedAdmin
                        ? isZh
                          ? '收起清單'
                          : 'Show less'
                        : isZh
                          ? `展開其餘 ${aboutText.admin.length - 6} 項`
                          : `Show remaining ${aboutText.admin.length - 6}`}
                    </button>
                  )}
                </motion.div>
              ) : null}

              {tab === 'service' ? (
                <motion.div
                  key="panel-service"
                  role="tabpanel"
                  tabIndex={0}
                  id="about-panel-service"
                  aria-labelledby="about-tab-service"
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18, ease: EDITORIAL_EASE }}
                >
                  <h4 className="font-editorial border-t-2 border-[var(--app-ink)]/85 pb-2 pt-4 text-lg font-semibold text-[var(--app-ink)]">
                    {aboutText.serviceLabel}
                  </h4>
                  <div className="border-t border-[var(--app-rule)]/70">
                    {(isExpandedService ? aboutText.service : aboutText.service.slice(0, 6)).map(
                      (item, idx) => renderChronoRow(item, idx),
                    )}
                  </div>
                  {aboutText.service.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setIsExpandedService(!isExpandedService)}
                      className={`${uiTokens.buttonOutline} mt-5 px-6 py-2.5 text-sm`}
                    >
                      {isExpandedService
                        ? isZh
                          ? '收起清單'
                          : 'Show less'
                        : isZh
                          ? `展開其餘 ${aboutText.service.length - 6} 項`
                          : `Show remaining ${aboutText.service.length - 6}`}
                    </button>
                  )}
                </motion.div>
              ) : null}

              {tab === 'awards' ? (
                <motion.div
                  key="panel-awards"
                  role="tabpanel"
                  tabIndex={0}
                  id="about-panel-awards"
                  aria-labelledby="about-tab-awards"
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18, ease: EDITORIAL_EASE }}
                >
                  <h4 className="font-editorial border-t-2 border-[var(--app-ink)]/85 pb-2 pt-4 text-lg font-semibold text-[var(--app-ink)]">
                    {aboutText.awardsLabel}
                  </h4>
                  <div className="border-t border-[var(--app-rule)]/70">
                    {aboutText.awards.slice(0, 6).map((item, idx) => {
                      const { main, period } = splitTitleAndDate(item);
                      return (
                        <div
                          key={`feat-${idx}`}
                          className="group/cv relative flex flex-col gap-1 border-b border-[var(--app-rule)]/70 px-3 py-4 transition-colors duration-150 last:border-b-0 hover:bg-[var(--app-hover)]/55 sm:flex-row sm:items-baseline sm:gap-5"
                        >
                          <span className="font-mono text-sm leading-snug text-[var(--app-muted)] transition-colors duration-200 [font-variant-numeric:tabular-nums] group-hover/cv:text-[var(--app-accent)] sm:w-48 sm:shrink-0">
                            {period ?? '—'}
                          </span>
                          <span className="flex flex-1 flex-wrap items-baseline gap-2 text-base leading-relaxed text-[var(--app-ink)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/cv:translate-x-0.5">
                            <span>{main}</span>
                            <span className="rounded-md border border-[#C88A2B]/40 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#8A560B] dark:border-[#F3DF87]/35 dark:text-[#F3DF87]">
                              {isZh ? '精選' : 'Featured'}
                            </span>
                          </span>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[#C88A2B] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/cv:scale-x-100"
                          />
                        </div>
                      );
                    })}
                    {aboutText.awards.length > 6 ? (
                      <>
                        <div className="border-b border-[var(--app-rule)]/70 px-3 pb-2 pt-6 text-xs font-semibold tracking-wide text-[var(--app-muted)]">
                          {isZh
                            ? `其他歷年榮譽（${aboutText.awards.length - 6} 項）`
                            : `Additional Honors (${aboutText.awards.length - 6})`}
                        </div>
                        {aboutText.awards.slice(6).map((item, idx) => renderChronoRow(item, idx + 6))}
                      </>
                    ) : null}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

export const AboutSection = memo(AboutSectionComponent);
