'use client';

import React, { memo, useCallback, useState } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { Award, ExternalLink, ShieldCheck, ZoomIn } from 'lucide-react';
import {
  scholarlyIndexCertificates,
  type VerifiedCertificate,
} from '@/lib/impactData';
import type { ImpactText } from '@/lib/i18n';
import {
  FigureLightboxModal,
  type FigureLightboxPayload,
} from './FigureLightboxModal';
import { EDITORIAL_EASE } from './EditorialMotion';
import { MagneticWrapper, SpecularTiltCard } from './InteractiveMotion';

type ScholarlyCertificatesPanelProps = {
  lang: 'en' | 'zh';
  labels: Pick<
    ImpactText,
    | 'certificatesTag'
    | 'certificatesTitle'
    | 'certificatesSubtitle'
    | 'verifyOnline'
    | 'inspectCert'
    | 'certIdLabel'
    | 'issuedLabel'
    | 'methodologyLink'
  >;
};

/** 2026 官方簽署排名驗證證書雙展櫃：支援高解析原圖燈箱放大與官方線上即時核驗 */
function ScholarlyCertificatesPanelComponent({
  lang,
  labels,
}: ScholarlyCertificatesPanelProps) {
  const reduceMotion = useReducedMotion();
  const isZh = lang === 'zh';
  const [lightbox, setLightbox] = useState<FigureLightboxPayload | null>(null);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  const openCertificateLightbox = useCallback(
    (cert: VerifiedCertificate) => {
      if (failedIds[cert.id]) return;
      const headline = isZh ? cert.headlineZh : cert.headlineEn;
      const field = isZh ? cert.fieldZh : cert.fieldEn;
      setLightbox({
        layoutId: `cert-plate-${cert.id}`,
        src: cert.imagePath,
        alt: `${headline} — ${field}`,
        title: `${headline} · ${field}`,
        journal: `${cert.issuer} · ${cert.certificateId}`,
        year: 2026,
      });
    },
    [failedIds, isZh],
  );

  const closeLightbox = useCallback(() => setLightbox(null), []);

  return (
    <LayoutGroup id="scholarly-certificates-gallery">
      <div id="scholarly-certificates" className="mb-14 scroll-mt-28">
        <div className="mb-6 flex flex-col items-start justify-between gap-3 md:flex-row md:items-end">
          <div className="max-w-4xl">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-editorial text-2xl font-semibold tracking-[-0.015em] text-[var(--app-ink)] sm:text-[1.75rem]">
                {labels.certificatesTitle}
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#C88A2B]/40 bg-[#D99B32]/12 px-2.5 py-1 font-mono text-xs font-semibold text-[#7A4B08] dark:border-[#F3DF87]/35 dark:bg-[#F3DF87]/10 dark:text-[#F3DF87]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                {labels.certificatesTag}
              </span>
            </div>
            <p className="mt-2 text-base leading-relaxed text-[var(--app-muted)]">
              {labels.certificatesSubtitle}{' '}
              <a
                href="https://scholarlyindex.com/methodology"
                target="_blank"
                rel="noopener noreferrer"
                className="whitespace-nowrap font-medium text-[var(--app-accent)] underline decoration-[var(--app-rule)] underline-offset-4 transition-colors hover:decoration-[var(--app-accent)]"
              >
                {labels.methodologyLink}
              </a>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {scholarlyIndexCertificates.map((cert, idx) => {
            const headline = isZh ? cert.headlineZh : cert.headlineEn;
            const field = isZh ? cert.fieldZh : cert.fieldEn;
            const subHighlight = isZh ? cert.subHighlightZh : cert.subHighlightEn;
            const badge = isZh ? cert.badgeZh : cert.badgeEn;
            const edition = isZh ? cert.editionZh : cert.editionEn;
            const cutoff = isZh ? cert.dataCutoffZh : cert.dataCutoffEn;
            const imgFailed = Boolean(failedIds[cert.id]);
            const layoutId = `cert-plate-${cert.id}`;

            return (
              <SpecularTiltCard key={cert.id}>
                <motion.article
                  initial={reduceMotion ? false : { opacity: 0.92, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.42,
                    delay: reduceMotion ? 0 : idx * 0.06,
                    ease: EDITORIAL_EASE,
                  }}
                  className="flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--app-rule)]/70 bg-[var(--app-surface-card)]/95 shadow-[0_22px_48px_-28px_rgba(16,32,44,0.22),inset_0_1px_0_rgba(255,255,255,0.75)] transition-colors duration-300 hover:border-[#C88A2B]/45 dark:shadow-[0_24px_52px_-28px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.05)] dark:hover:border-[#F3DF87]/35"
                >
                {/* 典藏證書頁眉線：輕柔紙面分隔與高對比印刷體徽章 */}
                <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 border-b border-[var(--app-rule)]/60 px-6 py-3.5">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-mono text-[11px] font-semibold tracking-tight text-[var(--app-ink)]">
                    <Award className="h-3.5 w-3.5 shrink-0 text-[#C88A2B]" aria-hidden />
                    {cert.program} · {cert.issuer} 2026
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-semibold text-[#7A4B08] dark:text-[#F3DF87]">
                    {badge}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-5 p-6">
                  {/* 證書標題與領域 */}
                  <div>
                    <div aria-hidden="true" className="mb-2.5 h-[2px] w-10 bg-[#C88A2B]" />
                    <h4 className="font-editorial text-2xl font-semibold leading-tight text-[var(--app-ink)] sm:text-[1.75rem]">
                      {headline}
                    </h4>
                    <p className="mt-1.5 text-base font-medium text-[var(--app-accent)]">
                      {field}
                    </p>
                    <p className="mt-1 text-sm text-[var(--app-muted)]">
                      {subHighlight}
                    </p>
                  </div>

                  {/* 官方證書深墨綠展櫃裱框：營造博物館級襯底層次，完整呈現 842:595 比例不裁切 */}
                  <div
                    role={imgFailed ? undefined : 'button'}
                    tabIndex={imgFailed ? undefined : 0}
                    aria-label={imgFailed ? undefined : `${labels.inspectCert} ${field}`}
                    onClick={() => openCertificateLightbox(cert)}
                    onKeyDown={(e) => {
                      if (!imgFailed && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        openCertificateLightbox(cert);
                      }
                    }}
                    className={`group relative overflow-hidden rounded-xl bg-[#11222B] p-3.5 ring-1 ring-[#F3DF87]/20 transition-colors hover:ring-[#F3DF87]/55 focus-visible:outline-2 focus-visible:outline-[var(--app-accent)] sm:p-4 ${
                      imgFailed ? '' : 'cursor-zoom-in'
                    }`}
                  >
                    <div className="relative aspect-[842/595] w-full overflow-hidden rounded-lg bg-[var(--app-figure-mat)] p-1">
                      {imgFailed ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center text-sm text-[var(--app-muted)]">
                          <ShieldCheck className="h-6 w-6 text-[#C88A2B]" aria-hidden />
                          <span>
                            {isZh
                              ? '證書預覽圖暫時無法載入，請點擊下方按鈕前往官方線上核驗。'
                              : 'Certificate preview unavailable. Please use the online verification button below.'}
                          </span>
                        </div>
                      ) : (
                        <motion.div
                          layoutId={reduceMotion ? undefined : layoutId}
                          className="h-full w-full"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={cert.imagePath}
                            alt={`${cert.issuer} ${headline} — ${field}`}
                            loading="lazy"
                            onError={() =>
                              setFailedIds((prev) => ({ ...prev, [cert.id]: true }))
                            }
                            className="editorial-figure-img h-full w-full object-contain transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]"
                          />
                        </motion.div>
                      )}
                    </div>

                    {!imgFailed ? (
                      <span className="pointer-events-none absolute bottom-5 right-5 z-10 inline-flex items-center gap-1 rounded-lg border border-[#F3DF87]/35 bg-[#0F1E26]/95 px-2.5 py-1 text-[11px] font-medium text-[#F4F1EA] backdrop-blur-sm transition-colors group-hover:bg-[#D99B32] group-hover:text-[#1A1205]">
                        <ZoomIn className="h-3 w-3" aria-hidden />
                        {labels.inspectCert}
                      </span>
                    ) : null}
                  </div>

                  {/* 四欄開放式水平細線量化指標（放大襯線讀數，保留清晰橫線） */}
                  <div className="grid grid-cols-2 gap-y-4 border-y border-[var(--app-rule)]/65 py-4 sm:grid-cols-4 sm:gap-x-4">
                    {cert.metrics.map((metric) => (
                      <div key={metric.labelEn} className="min-w-0">
                        <div className="text-xs leading-snug text-[var(--app-muted)]">
                          {isZh ? metric.labelZh : metric.labelEn}
                        </div>
                        <div className="font-editorial mt-1 text-xl font-semibold leading-tight text-[var(--app-ink)] [font-variant-numeric:tabular-nums] sm:text-[1.35rem]">
                          {metric.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 底部核驗資訊與行動按鈕 */}
                  <div className="mt-auto flex flex-col gap-3 pt-1">
                    <div className="min-w-0 space-y-1 text-xs text-[var(--app-muted)]">
                      <div className="break-all font-mono text-[var(--app-ink)]">
                        {labels.certIdLabel}: {cert.certificateId}
                      </div>
                      <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                        <span>{edition}</span>
                        <span aria-hidden="true">·</span>
                        <span>{cutoff}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono [font-variant-numeric:tabular-nums]">
                          {labels.issuedLabel} {cert.issuedDate}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <MagneticWrapper strength={4}>
                        <a
                          href={cert.verifyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--app-ink)] px-4 py-2 text-xs font-medium text-[var(--app-bg)] transition-colors hover:bg-[#D99B32] hover:text-[#1A1205]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                          {labels.verifyOnline}
                          <ExternalLink className="h-3 w-3 opacity-80" aria-hidden />
                        </a>
                      </MagneticWrapper>
                    </div>
                  </div>
                </div>
              </motion.article>
              </SpecularTiltCard>
            );
          })}
        </div>
      </div>

      <FigureLightboxModal
        lightbox={lightbox}
        closeLabel={isZh ? '關閉預覽' : 'Close preview'}
        onClose={closeLightbox}
      />
    </LayoutGroup>
  );
}

export const ScholarlyCertificatesPanel = memo(ScholarlyCertificatesPanelComponent);
