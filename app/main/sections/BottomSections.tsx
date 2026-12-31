'use client';

import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { Check, Copy, Download, ExternalLink, Mail } from 'lucide-react';
import { EDITORIAL_EASE, InkRule } from '@/app/components/EditorialMotion';
import { RadialRankGauge } from '@/app/components/RadialRankGauge';
import { ScholarlyCertificatesPanel } from '@/app/components/ScholarlyCertificatesPanel';
import { ColophonSeal, MagneticWrapper } from '@/app/components/InteractiveMotion';
import { copyTextToClipboard, getPreferredScrollBehavior } from '@/lib/clientUtils';
import { useRenderProfiler } from './useRenderProfiler';
import { uiTokens } from './uiTokens';
import { impactData, scholarlyIndexCertificates } from '@/lib/impactData';
import type { ContactText, ImpactText } from '@/lib/i18n';

const ACADEMIC_PROFILES = [
  {
    label: 'ORCID',
    href: 'https://orcid.org/0000-0002-7048-953X',
  },
  {
    label: 'Scopus',
    href: 'https://www.scopus.com/authid/detail.uri?authorId=48261225900',
  },
  {
    label: 'OpenAlex',
    href: 'https://openalex.org/authors/A5080105261',
  },
  {
    label: 'Scholarly Index',
    href: 'https://scholarlyindex.com/verify/SI2026-R-88E525B5-52968B5B',
  },
] as const;

const DEVELOPER_EMAIL = 'wl03112816@gmail.com';
const DEVELOPER_MAILTO =
  'mailto:wl03112816@gmail.com?subject=%E9%97%9C%E6%96%BC%E5%AD%B8%E8%A1%93%E7%B6%B2%E7%AB%99%E8%A8%AD%E8%A8%88%E8%88%87%E9%96%8B%E7%99%BC%E6%B4%BD%E8%A9%A2';

type BottomSectionsProps = {
  t: {
    impact: ImpactText;
    contact: ContactText;
  };
  lang: 'en' | 'zh';
  serverYear?: number;
  hIndexValue?: number | string;
  onDownloadVCard: () => void;
};

function BottomSectionsComponent({
  t,
  lang,
  serverYear = 2026,
  hIndexValue = 52,
  onDownloadVCard,
}: BottomSectionsProps) {
  useRenderProfiler('BottomSections');
  const reduceMotion = useReducedMotion();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [copyErrorField, setCopyErrorField] = useState<string | null>(null);
  const [vcardSaved, setVcardSaved] = useState(false);
  const impactGridRef = useRef<HTMLDivElement>(null);
  // 監測外層卡片網格而非 scaleX(0) 進度條，徹底杜絕東華 #1 黃條停留於 0% 空白
  const isImpactInView = useInView(impactGridRef, { once: true, amount: 0.05 });
  const isZh = lang === 'zh';

  const handleCopy = useCallback((key: string, text: string) => {
    void copyTextToClipboard(text).then((ok) => {
      if (ok) {
        setCopyErrorField(null);
        setCopiedField(key);
      } else {
        setCopiedField(null);
        setCopyErrorField(key);
      }
    });
  }, []);

  const handleVCardClick = useCallback(() => {
    onDownloadVCard();
    setVcardSaved(true);
  }, [onDownloadVCard]);

  const handleBackToTop = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: getPreferredScrollBehavior() });
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const handleFooterJump = useCallback((e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: 'start' });
    window.history.replaceState(null, '', `#${id}`);
  }, []);

  useEffect(() => {
    if (!copiedField && !copyErrorField) return;
    const timer = window.setTimeout(() => {
      setCopiedField(null);
      setCopyErrorField(null);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [copiedField, copyErrorField]);

  useEffect(() => {
    if (!vcardSaved) return;
    const timer = window.setTimeout(() => setVcardSaved(false), 2000);
    return () => window.clearTimeout(timer);
  }, [vcardSaved]);

  const primaryCert = scholarlyIndexCertificates[0];
  const certWorks =
    primaryCert?.metrics.find((m) => m.labelEn === 'Lifetime Works')?.value ?? '220';
  const certHIndex =
    primaryCert?.metrics.find((m) => m.labelEn === 'Global H-Index')?.value ?? '49';

  const institutions = [
    {
      key: 'ndhu' as const,
      index: '01.',
      name: t.impact.ndhu,
      location: t.impact.ndhuLocation,
      metrics: impactData.ndhu,
      ratio: Number(impactData.ndhu.hIndex.ratio),
      ratioPct: Math.min(100, Math.round(Number(impactData.ndhu.hIndex.ratio) * 100)),
      gaugeColor: '#F3DF87',
    },
    {
      key: 'fgu' as const,
      index: '02.',
      name: t.impact.fgu,
      location: t.impact.fguLocation,
      metrics: impactData.fgu,
      ratio: Number(impactData.fgu.hIndex.ratio),
      ratioPct: Math.min(100, Math.round(Number(impactData.fgu.hIndex.ratio) * 100)),
      gaugeColor: '#E88D84',
    },
  ];

  const isDevEmailCopied = copiedField === 'developer-email';
  const isDevEmailErr = copyErrorField === 'developer-email';
  const emailList = [t.contact.email, ...(t.contact.emailAdditional ?? [])];
  const phoneHref = t.contact.phoneHref ?? 'tel:+886-3-9871000,11010';

  return (
    <>
      {/* 學術影響力：東華 #1 與佛大 #2 270° 圓弧排名儀表環雙展櫃 */}
      <section
        id="impact"
        className="relative scroll-mt-16 overflow-hidden bg-[var(--app-bg)] py-20 md:py-24"
      >
        {/* 右上邊緣極淡軌道弧線裝飾 */}
        <svg
          aria-hidden="true"
          viewBox="0 0 320 320"
          className="pointer-events-none absolute -right-20 top-8 h-[280px] w-[280px] text-[var(--app-accent)] opacity-[0.06] dark:opacity-[0.08]"
        >
          <circle cx="160" cy="160" r="130" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 8" />
          <circle cx="160" cy="160" r="92" fill="none" stroke="#C88A2B" strokeWidth="0.9" />
          <circle cx="160" cy="30" r="3" fill="#C88A2B" />
        </svg>

        <div className="relative z-10 mx-auto max-w-6xl px-6">
          <div className="relative pb-4">
            <span
              aria-hidden="true"
              className="font-editorial pointer-events-none absolute -left-1 -top-5 z-0 select-none whitespace-nowrap text-5xl font-bold tracking-[0.06em] text-[var(--app-ink)]/[0.045] dark:text-[var(--app-ink)]/[0.065] sm:text-6xl lg:text-[4.25rem]"
            >
              GLOBAL IMPACT
            </span>
            <div className="relative z-10 flex flex-col items-start justify-between gap-3 md:flex-row md:items-end">
              <h2 className={uiTokens.sectionTitle}>
                {lang === 'en'
                  ? `${t.impact.title} ${t.impact.subtitle}`
                  : `${t.impact.title}${t.impact.subtitle}`}
              </h2>
              <p className="font-mono text-xs text-[var(--app-muted)]">
                {t.impact.source}
              </p>
            </div>
            <p className="relative z-10 mt-2.5 text-sm leading-relaxed text-[var(--app-muted)]">
              {isZh
                ? `口徑說明：首頁總覽採 Scopus 即時清單，H-Index ${hIndexValue}；官方證書區採 Scholarly Index 2026 版本 OpenAlex 資料庫統計至 2025/12/31，生涯著作 ${certWorks} 篇、H-Index ${certHIndex}；下方雙校排名採 AD Scientific Index Google Scholar 基準，東華 ${impactData.ndhu.hIndex.total}、佛大 ${impactData.fgu.hIndex.total}。`
                : `Database methodology: overview metrics use live Scopus records (H-Index ${hIndexValue}); verified certificates follow Scholarly Index 2026 OpenAlex data through Dec 31, 2025 (${certWorks} works, H-Index ${certHIndex}); institutional emblems below use AD Scientific Index Google Scholar baselines (NDHU ${impactData.ndhu.hIndex.total}, FGU ${impactData.fgu.hIndex.total}).`}
            </p>
          </div>
          <InkRule thick className="mb-8" />

          {/* 三欄國際影響力關鍵頭條帶（源自官方驗證與雙校排名數據） */}
          <div className="mb-12 grid grid-cols-1 divide-y divide-[var(--app-rule)]/60 border-b border-[var(--app-rule)]/75 pb-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:pb-8">
            <div className="py-4 sm:py-0 sm:pr-6">
              <div className="font-editorial text-3xl font-semibold tracking-tight text-[var(--app-ink)] sm:text-4xl">
                Top 1%
              </div>
              <p className="mt-1.5 text-sm text-[var(--app-muted)]">
                {isZh ? '材料科學全球頂尖學者 · Scholarly Index 2026' : 'Materials Science · Scholarly Index 2026'}
              </p>
            </div>
            <div className="py-4 sm:px-6 sm:py-0">
              <div className="font-editorial text-3xl font-semibold tracking-tight text-[var(--app-ink)] [font-variant-numeric:tabular-nums] sm:text-4xl">
                #145 · TW #1
              </div>
              <p className="mt-1.5 text-sm text-[var(--app-muted)]">
                {isZh ? '過渡金屬氧化物奈米材料 · 全球排名與台灣第 1' : 'Transition Metal Oxide Nanomaterials'}
              </p>
            </div>
            <div className="py-4 sm:pl-6 sm:py-0">
              <div className="font-editorial text-3xl font-semibold tracking-tight text-[var(--app-ink)] sm:text-4xl">
                {isZh ? '東華 #1 · 佛光 #2' : 'NDHU #1 · FGU #2'}
              </div>
              <p className="mt-1.5 text-sm text-[var(--app-muted)]">
                {isZh ? 'AD Scientific Index 雙校全校排名' : 'AD Scientific Index University Ranks'}
              </p>
            </div>
          </div>

          {/* Scholarly Index 2026 官方簽署驗證證書雙展櫃 */}
          <ScholarlyCertificatesPanel lang={lang} labels={t.impact} />

          {/* AD Scientific Index 機構排名儀表環小標題 */}
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-editorial text-2xl font-semibold tracking-[-0.015em] text-[var(--app-ink)]">
              {isZh ? 'AD Scientific Index 雙校影響力排名' : 'AD Scientific Index Institutional Gauges'}
            </h3>
            <span className="font-mono text-xs text-[var(--app-muted)]">
              {isZh ? '東華 #1 · 佛光 #2' : 'NDHU #1 · FGU #2'}
            </span>
          </div>

          <div
            ref={impactGridRef}
            className="relative grid grid-cols-1 overflow-hidden rounded-2xl bg-[#16231E] text-[#F4F1EA] ring-1 ring-[#2C473C]/55 lg:grid-cols-2 lg:divide-x lg:divide-[#2B4339]/55"
          >
            {/* 角落極淡六角晶格網紋，呼應首屏光學晶格語彙 */}
            <svg
              aria-hidden="true"
              viewBox="0 0 220 180"
              className="pointer-events-none absolute -bottom-6 -right-4 h-44 w-56 text-[#F3DF87] opacity-[0.08]"
            >
              <polygon points="60,20 100,43 100,89 60,112 20,89 20,43" fill="none" stroke="currentColor" strokeWidth="1" />
              <polygon points="140,20 180,43 180,89 140,112 100,89 100,43" fill="none" stroke="currentColor" strokeWidth="1" />
              <polygon points="100,89 140,112 140,158 100,181 60,158 60,112" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>

            {institutions.map((inst, idx) => (
              <motion.div
                key={inst.key}
                initial={reduceMotion ? false : { opacity: 0.92, y: 6 }}
                animate={isImpactInView || reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0.92, y: 6 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.3,
                  delay: reduceMotion ? 0 : idx * 0.04,
                  ease: EDITORIAL_EASE,
                }}
                className={`group/inst relative p-6 sm:p-8 ${idx > 0 ? 'border-t border-[#2B4339]/55 lg:border-t-0' : ''}`}
              >
                {/* 懸停柔和機構主題色暈光 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover/inst:opacity-100"
                  style={{
                    background: `radial-gradient(ellipse 65% 65% at 25% 55%, ${inst.gaugeColor}18, transparent 70%)`,
                  }}
                />
                <div className="relative z-10 mb-6 flex flex-col items-start gap-2.5 border-b border-[#2B4339]/65 pb-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <div>
                    <h3 className="font-editorial text-xl font-semibold text-[#F4F1EA] sm:text-2xl">
                      {inst.name}
                    </h3>
                    <p className="mt-1 font-mono text-xs text-[#A7C4B8]">
                      {inst.location}
                    </p>
                  </div>
                  <span
                    className="shrink-0 font-mono text-sm font-semibold [font-variant-numeric:tabular-nums]"
                    style={{ color: inst.gaugeColor }}
                  >
                    {t.impact.ratio} {inst.metrics.hIndex.ratio}
                  </span>
                </div>

                {/* 圓弧排名徽章 ＋ 無框細線機構指標規格表 */}
                <div className="relative z-10 flex flex-col items-center gap-6 sm:flex-row sm:items-center">
                  <RadialRankGauge
                    universityRank={inst.metrics.uniRank}
                    ratio={inst.ratio}
                    accentColor={inst.gaugeColor}
                    label={isZh ? '全校排名' : 'UNI RANK'}
                  />

                  <div className="w-full flex-1">
                    <div className="grid grid-cols-2 divide-x divide-[#2B4339]/60 border-b border-[#2B4339]/65 pb-4">
                      <div className="pr-4">
                        <div className="text-xs text-[#A7C4B8]">{t.impact.worldRank}</div>
                        <div className="font-editorial mt-1 text-[1.7rem] font-semibold leading-tight text-[#F4F1EA] [font-variant-numeric:tabular-nums]">
                          {inst.metrics.worldRank}
                        </div>
                      </div>
                      <div className="pl-4">
                        <div className="text-xs text-[#A7C4B8]">{t.impact.countryRank}</div>
                        <div className="font-editorial mt-1 text-[1.7rem] font-semibold leading-tight text-[#F4F1EA] [font-variant-numeric:tabular-nums]">
                          #{inst.metrics.countryRank}
                        </div>
                      </div>
                    </div>

                    <div className="pt-4">
                      <div className="mb-2.5 flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-medium text-[#F4F1EA]">{t.impact.hIndex}</span>
                        <span className="font-mono text-xs text-[#A7C4B8] [font-variant-numeric:tabular-nums]">
                          {t.impact.total}{' '}
                          <strong className="text-[#F4F1EA]">{inst.metrics.hIndex.total}</strong> ·{' '}
                          {t.impact.last5}{' '}
                          <strong style={{ color: inst.gaugeColor }}>
                            {inst.metrics.hIndex.last5}
                          </strong>
                        </span>
                      </div>
                      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[#2B4339]">
                        <motion.div
                          initial={reduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                          animate={{ scaleX: isImpactInView || reduceMotion ? 1 : 0 }}
                          transition={{
                            duration: reduceMotion ? 0 : 0.72,
                            delay: reduceMotion ? 0 : 0.08 + idx * 0.06,
                            ease: EDITORIAL_EASE,
                          }}
                          style={{
                            transformOrigin: 'left',
                            width: `${inst.ratioPct}%`,
                            backgroundColor: inst.gaugeColor,
                          }}
                          className="relative h-full overflow-hidden rounded-full will-change-transform"
                        >
                          {isImpactInView && !reduceMotion ? (
                            <span
                              aria-hidden="true"
                              className="animate-bar-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                            />
                          ) : null}
                        </motion.div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 聯絡方式：不對稱 5/7 學術版本頁尾（左校區與電子名片 ＋ 右四列細線通訊錄） */}
      <section
        id="contact"
        className="relative scroll-mt-16 overflow-hidden bg-[var(--app-bg-alt)] pb-8 pt-20 md:pt-24"
      >
        <div className="mx-auto max-w-6xl px-6">
          <InkRule thick />

          <div className="grid grid-cols-1 gap-10 pt-10 lg:grid-cols-12 lg:gap-12">
            {/* 左 5 欄：版本級大標、邀請語、雙校座標表、旋轉學術印記章與電子名片按鈕 */}
            <div className="relative lg:col-span-5">
              <span
                aria-hidden="true"
                className="font-editorial pointer-events-none absolute -left-1 -top-5 z-0 select-none whitespace-nowrap text-4xl font-bold tracking-[0.04em] text-[var(--app-ink)]/[0.04] dark:text-[var(--app-ink)]/[0.06] sm:text-5xl lg:text-[2.95rem]"
              >
                CORRESPONDENCE
              </span>

              <div className="relative z-10 flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-editorial text-4xl font-semibold leading-[1.12] tracking-[-0.025em] text-[var(--app-ink)] sm:text-5xl">
                    {lang === 'en'
                      ? `${t.contact.title} ${t.contact.subtitle}`
                      : `${t.contact.title}${t.contact.subtitle}`}
                  </h2>
                  <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--app-body)] sm:text-[15px]">
                    {isZh
                      ? '歡迎學術研究合作、國際講學邀約，以及博士後與研究生指導洽詢。'
                      : 'Open to international research collaborations, keynote lectures, and graduate supervision inquiries.'}
                  </p>
                </div>

                <ColophonSeal className="hidden h-[112px] w-[112px] sm:inline-flex" />
              </div>

              {/* 雙校區實地經緯座標細線條列 */}
              <div className="relative z-10 mt-6 divide-y divide-[var(--app-rule)]/65 border-y border-[var(--app-rule)]/65 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                  <span className="font-medium text-[var(--app-ink)]">
                    {isZh ? '佛光大學 · 宜蘭礁溪' : 'Fo Guang Univ. · Yilan'}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--app-muted)] [font-variant-numeric:tabular-nums]">
                    24.81°N · 121.72°E
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                  <span className="font-medium text-[var(--app-ink)]">
                    {isZh ? '國立東華大學物理系 · 花蓮壽豐' : 'NDHU Physics · Hualien'}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--app-muted)] [font-variant-numeric:tabular-nums]">
                    23.90°N · 121.54°E
                  </span>
                </div>
              </div>

              <div className="relative z-10 mt-7">
                <MagneticWrapper strength={4}>
                  <button
                    type="button"
                    onClick={handleVCardClick}
                    title={t.contact.vcardModal.downloadTooltip}
                    className={`${uiTokens.buttonOutline} inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-sm sm:text-base`}
                  >
                    {vcardSaved ? (
                      <>
                        <Check className="h-4 w-4 text-[var(--app-accent)]" aria-hidden />
                        <span className="text-[var(--app-accent)]">
                          {isZh ? '已下載電子名片' : 'vCard downloaded'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" aria-hidden />
                        {t.contact.vcard}
                      </>
                    )}
                  </button>
                </MagneticWrapper>
              </div>
            </div>

            {/* 右 7 欄：四列細線分隔通訊帳本（懸停墨線展開與柔背景回饋，零空洞白卡） */}
            <div className="divide-y divide-[var(--app-rule)]/75 border-y border-[var(--app-rule)]/75 lg:col-span-7">
              {/* 列 1：電子郵件 */}
              <div className="group/row relative -mx-2 grid grid-cols-1 items-baseline gap-2 rounded-sm px-2 py-5 transition-colors hover:bg-[var(--app-surface-card)]/45 sm:grid-cols-[112px_1fr_auto] sm:gap-4">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--app-muted)]">
                  {t.contact.labelEmail}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  {emailList.map((val) => (
                    <a
                      key={val}
                      href={`mailto:${val}`}
                      className="font-editorial break-words text-xl font-medium text-[var(--app-ink)] transition-colors hover:text-[var(--app-accent)] hover:underline sm:text-[1.42rem]"
                    >
                      {val}
                    </a>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('email', t.contact.email)}
                  aria-label={`${t.contact.copyAction} ${t.contact.labelEmail}`}
                  className="inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm text-[var(--app-muted)] transition-colors hover:bg-[var(--app-hover)] hover:text-[var(--app-ink)] sm:min-h-[32px]"
                >
                  {copiedField === 'email' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--app-accent)]" aria-hidden />
                      <span className="text-[var(--app-accent)]">{t.contact.copiedAction}</span>
                    </>
                  ) : copyErrorField === 'email' ? (
                    <span className="text-[#9E3B33]">{isZh ? '複製失敗' : 'Copy failed'}</span>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                      {t.contact.copyAction}
                    </>
                  )}
                </button>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[var(--app-accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/row:scale-x-100"
                />
              </div>

              {/* 列 2：電話 */}
              <div className="group/row relative -mx-2 grid grid-cols-1 items-baseline gap-2 rounded-sm px-2 py-5 transition-colors hover:bg-[var(--app-surface-card)]/45 sm:grid-cols-[112px_1fr_auto] sm:gap-4">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--app-muted)]">
                  {t.contact.labelPhone}
                </span>
                <a
                  href={phoneHref}
                  className="font-editorial text-xl font-medium text-[var(--app-ink)] transition-colors hover:text-[var(--app-accent)] hover:underline [font-variant-numeric:tabular-nums] sm:text-[1.42rem]"
                >
                  {t.contact.phone}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('phone', t.contact.phone)}
                  aria-label={`${t.contact.copyAction} ${t.contact.labelPhone}`}
                  className="inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm text-[var(--app-muted)] transition-colors hover:bg-[var(--app-hover)] hover:text-[var(--app-ink)] sm:min-h-[32px]"
                >
                  {copiedField === 'phone' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--app-accent)]" aria-hidden />
                      <span className="text-[var(--app-accent)]">{t.contact.copiedAction}</span>
                    </>
                  ) : copyErrorField === 'phone' ? (
                    <span className="text-[#9E3B33]">{isZh ? '複製失敗' : 'Copy failed'}</span>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                      {t.contact.copyAction}
                    </>
                  )}
                </button>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[var(--app-accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/row:scale-x-100"
                />
              </div>

              {/* 列 3：傳真 */}
              <div className="group/row relative -mx-2 grid grid-cols-1 items-baseline gap-2 rounded-sm px-2 py-5 transition-colors hover:bg-[var(--app-surface-card)]/45 sm:grid-cols-[112px_1fr_auto] sm:gap-4">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--app-muted)]">
                  {t.contact.labelFax}
                </span>
                <span className="font-mono text-base text-[var(--app-ink)] [font-variant-numeric:tabular-nums] sm:text-lg">
                  {t.contact.fax}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('fax', t.contact.fax)}
                  aria-label={`${t.contact.copyAction} ${t.contact.labelFax}`}
                  className="inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm text-[var(--app-muted)] transition-colors hover:bg-[var(--app-hover)] hover:text-[var(--app-ink)] sm:min-h-[32px]"
                >
                  {copiedField === 'fax' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--app-accent)]" aria-hidden />
                      <span className="text-[var(--app-accent)]">{t.contact.copiedAction}</span>
                    </>
                  ) : copyErrorField === 'fax' ? (
                    <span className="text-[#9E3B33]">{isZh ? '複製失敗' : 'Copy failed'}</span>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                      {t.contact.copyAction}
                    </>
                  )}
                </button>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[var(--app-accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/row:scale-x-100"
                />
              </div>

              {/* 列 4：國際學術檔案連結（純文字底線排印，零膠囊標籤框） */}
              <div className="group/row relative -mx-2 grid grid-cols-1 items-baseline gap-2 rounded-sm px-2 py-5 transition-colors hover:bg-[var(--app-surface-card)]/45 sm:grid-cols-[112px_1fr] sm:gap-4">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--app-muted)]">
                  {isZh ? '學術檔案' : 'Profiles'}
                </span>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
                  {ACADEMIC_PROFILES.map((profile) => (
                    <a
                      key={profile.label}
                      href={profile.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1 text-sm font-medium text-[var(--app-ink)] underline decoration-[var(--app-rule)] underline-offset-4 transition-colors hover:text-[var(--app-accent)] hover:decoration-[var(--app-accent)] sm:text-base"
                    >
                      <span>{profile.label}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[var(--app-muted)]" aria-hidden />
                    </a>
                  ))}
                </div>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[var(--app-accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/row:scale-x-100"
                />
              </div>
            </div>
          </div>

          <footer className="mt-16 border-t border-[var(--app-rule)] pb-12 pt-6 text-sm text-[var(--app-muted)] sm:text-[15px]">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <p>
                  {t.contact.footer.replace(/\{year\}/g, String(serverYear))}
                </p>
                <div className="hidden items-center gap-x-3.5 text-sm md:flex">
                  {[
                    { id: 'research', zh: '研究領域', en: 'Research' },
                    { id: 'publications', zh: '發表著作', en: 'Publications' },
                    { id: 'about', zh: '學術歷程', en: 'Journey' },
                    { id: 'impact', zh: '學術影響力', en: 'Impact' },
                  ].map((nav) => (
                    <a
                      key={nav.id}
                      href={`#${nav.id}`}
                      onClick={(e) => handleFooterJump(e, nav.id)}
                      className="text-[var(--app-muted)] transition-colors hover:text-[var(--app-ink)]"
                    >
                      {isZh ? nav.zh : nav.en}
                    </a>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="inline-flex items-center gap-1.5">
                  <span>
                    {isZh ? '網頁設計與開發：' : 'Designed & Developed by '}
                    <a
                      href={DEVELOPER_MAILTO}
                      title={
                        isZh
                          ? `寄信聯絡陳奕廷 (${DEVELOPER_EMAIL})`
                          : `Email Yiting Chen (${DEVELOPER_EMAIL})`
                      }
                      className="font-medium text-[var(--app-ink)] underline decoration-[var(--app-rule)] underline-offset-4 transition-colors hover:text-[var(--app-accent)] hover:decoration-[var(--app-ink)]"
                    >
                      {isZh ? '陳奕廷' : 'Yiting Chen'}
                    </a>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('developer-email', DEVELOPER_EMAIL)}
                    title={
                      isDevEmailCopied
                        ? isZh
                          ? '已複製信箱'
                          : 'Email copied'
                        : isZh
                          ? `複製信箱 (${DEVELOPER_EMAIL})`
                          : `Copy email (${DEVELOPER_EMAIL})`
                    }
                    aria-label={
                      isZh
                        ? `複製陳奕廷信箱 ${DEVELOPER_EMAIL}`
                        : `Copy Yiting Chen's email ${DEVELOPER_EMAIL}`
                    }
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1 rounded-md p-1 text-[var(--app-muted)] transition-colors hover:bg-[var(--app-hover)] hover:text-[var(--app-ink)]"
                  >
                    {isDevEmailCopied ? (
                      <>
                        <Check className="h-4 w-4 text-[var(--app-accent)]" aria-hidden />
                        <span className="text-sm text-[var(--app-accent)]">
                          {isZh ? '已複製' : 'Copied'}
                        </span>
                      </>
                    ) : isDevEmailErr ? (
                      <span className="text-xs text-[#9E3B33]">
                        {isZh ? '失敗' : 'Err'}
                      </span>
                    ) : (
                      <Mail className="h-4 w-4" aria-hidden />
                    )}
                  </button>
                </span>

                <span aria-hidden="true" className="text-[var(--app-rule)]">
                  ·
                </span>

                <a
                  href="#top"
                  onClick={handleBackToTop}
                  className="inline-flex min-h-[40px] items-center rounded-md px-3 py-1 text-[var(--app-ink)] transition-colors hover:bg-[var(--app-hover)] hover:text-[var(--app-accent)]"
                >
                  {isZh ? '回到頂部 ↑' : 'Back to top ↑'}
                </a>
              </div>
            </div>
          </footer>
        </div>
      </section>
    </>
  );
}

export const BottomSections = memo(BottomSectionsComponent);
