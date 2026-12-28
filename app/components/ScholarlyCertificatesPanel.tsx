'use client';

import React, { memo, useCallback, useState } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { Award, ExternalLink, FileDown, ShieldCheck, ZoomIn } from 'lucide-react';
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

type ScholarlyCertificatesPanelProps = {
  lang: 'en' | 'zh';
  labels: Pick<
    ImpactText,
    | 'certificatesTag'
    | 'certificatesTitle'
    | 'certificatesSubtitle'
    | 'verifyOnline'
    | 'downloadPdf'
    | 'inspectCert'
    | 'certIdLabel'
    | 'issuedLabel'
    | 'methodologyLink'
  >;
};

/** 2026 官方簽署排名驗證證書雙展櫃：支援高解析原圖燈箱放大、官方即時核驗與 PDF 下載 */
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
      <div id="scholarly-certificates" className="mb-14 scroll-mt-24">
        <div className="mb-6 flex flex-col items-start justify-between gap-3 md:flex-row md:items-end">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-editorial text-2xl font-semibold tracking-[-0.015em] text-[var(--app-ink)] sm:text-[1.75rem]">
                {labels.certificatesTitle}
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C88A2B]/40 bg-[#D99B32]/15 px-3 py-1 font-mono text-xs font-semibold text-[#7A4B08] dark:border-[#F3DF87]/35 dark:bg-[#F3DF87]/12 dark:text-[#F3DF87]">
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
                className="font-medium text-[var(--app-accent)] underline decoration-[var(--app-rule)] underline-offset-4 transition-colors hover:decoration-[var(--app-accent)]"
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
              <motion.article
                key={cert.id}
                initial={reduceMotion ? false : { opacity: 0.92, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.42,
                  delay: reduceMotion ? 0 : idx * 0.06,
                  ease: EDITORIAL_EASE,
                }}
                className="atlas-card flex flex-col overflow-hidden"
              >
                {/* 琥珀金榮譽標誌帶，深墨文字確保 AAA 對比度 */}
                <div className="flex min-h-[46px] flex-wrap items-center justify-between gap-2 bg-[#D99B32] px-4 py-2.5 text-[#1A1205] sm:flex-nowrap">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-mono text-[11px] font-bold tracking-tight">
                    <Award className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {cert.program} · {cert.issuer} 2026
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-[#1A1205] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#F3DF87]">
                    {badge}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-5 p-5 sm:p-6">
                  {/* 證書標題與領域 */}
                  <div>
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

                  {/* 官方證書原圖框：完整呈現 842:595 比例不裁切，支援點擊燈箱檢視 */}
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
                    className={`group relative overflow-hidden rounded-2xl border border-[var(--app-rule)] bg-[var(--app-figure-mat)] p-2.5 transition-colors hover:border-[#C88A2B]/70 focus-visible:outline-2 focus-visible:outline-[var(--app-accent)] ${
                      imgFailed ? '' : 'cursor-zoom-in'
                    }`}
                  >
                    <div className="relative aspect-[842/595] w-full overflow-hidden rounded-lg bg-[var(--app-figure-mat)]">
                      {imgFailed ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center text-sm text-[var(--app-muted)]">
                          <ShieldCheck className="h-6 w-6 text-[#C88A2B]" aria-hidden />
                          <span>
                            {isZh
                              ? '證書預覽圖暫時無法載入，請點擊下方按鈕下載 PDF 原檔。'
                              : 'Certificate preview unavailable. Please download the original PDF below.'}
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
                      <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full border border-[#1A1205]/15 bg-[#152820]/90 px-2.5 py-1 text-[11px] font-medium text-[#F4F1EA] shadow-sm backdrop-blur-sm transition-colors group-hover:bg-[#D99B32] group-hover:text-[#1A1205]">
                        <ZoomIn className="h-3 w-3" aria-hidden />
                        {labels.inspectCert}
                      </span>
                    ) : null}
                  </div>

                  {/* 四欄官方量化指標 */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {cert.metrics.map((metric) => (
                      <div
                        key={metric.labelEn}
                        className="rounded-xl border border-[var(--app-rule)]/80 bg-[var(--app-hover)]/65 px-3 py-2.5"
                      >
                        <div className="text-xs leading-snug text-[var(--app-muted)]">
                          {isZh ? metric.labelZh : metric.labelEn}
                        </div>
                        <div className="font-editorial mt-1 text-lg font-semibold leading-tight text-[var(--app-ink)] [font-variant-numeric:tabular-nums]">
                          {metric.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 底部核驗資訊與行動按鈕（上下分行避免半寬卡片擠壓斷行） */}
                  <div className="mt-auto flex flex-col gap-3 border-t border-[var(--app-rule)] pt-4">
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
                      <a
                        href={cert.verifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-ink)] px-4 py-2 text-xs font-medium text-[var(--app-bg)] transition-colors hover:bg-[#D99B32] hover:text-[#1A1205]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                        {labels.verifyOnline}
                        <ExternalLink className="h-3 w-3 opacity-80" aria-hidden />
                      </a>
                      <a
                        href={cert.pdfPath}
                        download={cert.pdfFilename}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-rule)] bg-[var(--app-surface-card)] px-4 py-2 text-xs font-medium text-[var(--app-ink)] transition-colors hover:border-[var(--app-ink)] hover:bg-[var(--app-hover)]"
                      >
                        <FileDown className="h-3.5 w-3.5" aria-hidden />
                        {labels.downloadPdf}
                      </a>
                    </div>
                  </div>
                </div>
              </motion.article>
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
