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
        className="flex flex-col gap-1 border-b border-[var(--app-rule)]/70 px-3 py-4 transition-colors duration-150 last:border-b-0 hover:bg-[var(--app-hover)]/60 sm:flex-row sm:items-baseline sm:gap-5"
      >
        <span className="font-mono text-sm leading-snug text-[var(--app-muted)] [font-variant-numeric:tabular-nums] sm:w-48 sm:shrink-0">
          {period}
        </span>
        <span className="flex-1 text-base leading-relaxed text-[var(--app-ink)]">
          {main}
        </span>
      </div>
    );
  }
  return (
    <div
      key={key}
      className="border-b border-[var(--app-rule)]/70 px-3 py-4 text-base leading-relaxed text-[var(--app-ink)] last:border-b-0 hover:bg-[var(--app-hover)]/60"
    >
      {main}
    </div>
  );
}

function AboutSectionComponent({ aboutText, lang }: AboutSectionProps) {
  useRenderProfiler('AboutSection');
  const reduceMotion = useReducedMotion();
  const [tab, setTab] = useState<AboutTab>('roles');
  const [aboutUrlHydrated, setAboutUrlHydrated] = useState(false);
  const [isExpandedAdmin, setIsExpandedAdmin] = useState(false);
  const [isExpandedService, setIsExpandedService] = useState(false);
  const [portraitError, setPortraitError] = useState(false);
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
      setPortraitError(true);
    }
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
  const highlightedHonors = aboutText.awards.slice(0, 6);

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
        <div className="pb-4">
          <h2 className={uiTokens.sectionTitle}>
            {lang === 'en'
              ? `${aboutText.title} ${aboutText.subtitle}`
              : `${aboutText.title}${aboutText.subtitle}`}
          </h2>
        </div>
        <InkRule thick className="mb-8" />

        {/* 頂部三欄細線重點榮譽總帳（瑞士網格線分隔，零浮動圖示卡片） */}
        {highlightedHonors.length > 0 ? (
          <div className="mb-12">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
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

            <div className="group/honors grid grid-cols-1 gap-x-9 border-t border-[var(--app-rule)]/75 sm:grid-cols-2 lg:grid-cols-3">
              {highlightedHonors.map((honor, idx) => {
                const { main, period } = splitTitleAndDate(honor);
                return (
                  <motion.div
                    key={idx}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.36,
                      delay: reduceMotion ? 0 : idx * 0.035,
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
                    <p className="text-base font-medium leading-snug text-[var(--app-ink)]">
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
          </div>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
          {/* 左側黏性開放式個人檔案欄：雙層裱紙肖像 ＋ 真實學術座標 ＋ 細線分頁軌 */}
          <div className="lg:sticky lg:top-24 lg:col-span-4">
            <div className="flex items-start gap-4">
              <div className="group/portrait relative shrink-0">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-xl border border-[#C88A2B]/40 bg-[#C88A2B]/10 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/portrait:translate-x-2.5 group-hover/portrait:translate-y-2.5"
                />
                <div className="relative z-10 h-24 w-20 overflow-hidden rounded-xl border border-[var(--app-rule)]/70 bg-[var(--portrait-mat)]">
                  {portraitError ? (
                    <div className="font-editorial flex h-full w-full items-center justify-center text-lg font-semibold text-[var(--app-muted)]">
                      YRM
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      ref={portraitImgRef}
                      src="/profile-avatar.webp"
                      alt={isZh ? '馬遠榮副校長肖像照' : 'Portrait of Prof. Yuan-Ron Ma'}
                      width={80}
                      height={96}
                      loading="lazy"
                      onError={() => setPortraitError(true)}
                      className="h-full w-full scale-110 object-cover object-[50%_18%] mix-blend-multiply contrast-[1.04] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/portrait:scale-[1.15] dark:brightness-[0.95]"
                    />
                  )}
                </div>
              </div>
              <div className="min-w-0 pt-0.5">
                <h3 className="font-editorial text-xl font-semibold text-[var(--app-ink)]">
                  {isZh ? '馬遠榮 副校長' : 'Prof. Yuan-Ron Ma · Vice President'}
                </h3>
                <p className="mt-1 text-sm text-[var(--app-muted)]">
                  {isZh ? '佛光大學 · 國立東華大學' : 'Fo Guang University · NDHU'}
                </p>
                <span className="mt-1.5 block font-mono text-xs text-[var(--app-accent)]">
                  {aboutText.leadership}
                </span>
              </div>
            </div>

            <p className="mt-5 text-base leading-[1.82] text-[var(--app-body)]">
              {aboutText.leadershipDesc}
            </p>

            {/* 精要真實學術座標摘要 */}
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--app-rule)]/65 pt-4 text-xs">
              <div>
                <div className="font-medium text-[var(--app-ink)]">
                  {isZh ? '英國諾丁漢大學' : 'Univ. of Nottingham'}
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
                          className="flex flex-col gap-1 border-b border-[var(--app-rule)]/70 px-3 py-4 transition-colors duration-150 last:border-b-0 hover:bg-[var(--app-hover)]/60 sm:flex-row sm:items-baseline sm:gap-5"
                        >
                          <span className="font-mono text-sm leading-snug text-[var(--app-muted)] [font-variant-numeric:tabular-nums] sm:w-48 sm:shrink-0">
                            {period ?? '—'}
                          </span>
                          <span className="flex flex-1 flex-wrap items-baseline gap-2 text-base leading-relaxed text-[var(--app-ink)]">
                            <span>{main}</span>
                            <span className="rounded-md border border-[#C88A2B]/40 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#8A560B] dark:border-[#F3DF87]/35 dark:text-[#F3DF87]">
                              {isZh ? '精選' : 'Featured'}
                            </span>
                          </span>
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
