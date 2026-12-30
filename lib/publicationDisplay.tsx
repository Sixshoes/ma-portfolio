import type { ReactNode } from 'react';
import { extractDoiIdentifier, type Publication } from '@/lib/publications';

export function formatCitationString(pub: Publication): string {
  const parts: string[] = [];
  if (pub.authors?.trim()) parts.push(`${pub.authors.trim()}.`);
  if (pub.year > 0) parts.push(`(${pub.year}).`);
  parts.push(`${pub.title}.`);
  if (pub.journal && pub.journal !== 'Unknown') parts.push(`${pub.journal}.`);
  if (pub.doi) parts.push(pub.doi);
  return parts.join(' ');
}

export function formatBibTeXString(pub: Publication): string {
  const bareDoi = extractDoiIdentifier(pub.doi);
  const firstWord =
    pub.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .find((w) => w.length >= 3 && !['the', 'and', 'for', 'with', 'from', 'into'].includes(w)) ??
    'paper';
  const citeKey = `ma${pub.year > 0 ? pub.year : 'nd'}${firstWord}`;
  const authorsBib = pub.authors?.trim()
    ? pub.authors
        .split(/,\s*/)
        .map((a) => a.trim())
        .filter(Boolean)
        .join(' and ')
    : 'Ma, Yuan-Ron';
  const escapeBraces = (s: string) => s.replace(/[{}]/g, '');

  const lines = [
    `@article{${citeKey},`,
    `  author  = {${escapeBraces(authorsBib)}},`,
    `  title   = {${escapeBraces(pub.title)}},`,
  ];
  if (pub.journal && pub.journal !== 'Unknown') {
    lines.push(`  journal = {${escapeBraces(pub.journal)}},`);
  }
  if (pub.year > 0) {
    lines.push(`  year    = {${pub.year}},`);
  }
  if (bareDoi) {
    lines.push(`  doi     = {${bareDoi}},`);
  } else if (pub.doi) {
    lines.push(`  url     = {${pub.doi}},`);
  }
  lines.push('}');
  return lines.join('\n');
}

/** 通訊／第一作者優先，再以引用排序，取前 N 篇作為置頂代表作 */
export function computeFeaturedPublications(list: Publication[], n = 3): Publication[] {
  if (list.length === 0) return [];
  const sorted = [...list].sort((a, b) => {
    if (a.is_star === '是' && b.is_star !== '是') return -1;
    if (a.is_star !== '是' && b.is_star === '是') return 1;
    return b.citations - a.citations;
  });
  return sorted.slice(0, n);
}

export function parseTakeawayLines(takeaway?: string): string[] {
  if (!takeaway?.trim()) return [];
  return takeaway
    .split(/\||\n+/g)
    .map((s) => s.trim())
    .filter(Boolean);
}

const HIGHLIGHT_NAME =
  /(馬遠榮|Yuan[\s\u2010-\u2015\u2212-]+Ron\s+Ma|Y\.?\s*[\u2010-\u2015\u2212-]?\s*R\.?\s+Ma|\bMa\s*,\s*(?:Yuan[\s\u2010-\u2015\u2212-]+Ron|Y\.?\s*[\u2010-\u2015\u2212-]?\s*R\.?))/i;

export function splitAuthorsHighlighted(authors: string): ReactNode[] {
  const delimiter = authors.includes(';') ? /;\s*/ : /,\s*/;
  const separator = authors.includes(';') ? '; ' : ', ';
  const segments = authors.split(delimiter).filter(Boolean);
  return segments.map((segment, i) => {
    const isLead = HIGHLIGHT_NAME.test(segment);
    const node = isLead ? (
      <strong
        key={i}
        className="font-semibold text-[var(--app-ink)] underline decoration-[var(--app-accent)]/60 underline-offset-4"
      >
        {segment}
      </strong>
    ) : (
      <span key={i} className="text-[var(--app-muted)]">
        {segment}
      </span>
    );
    return (
      <span key={`wrap-${i}`}>
        {i > 0 ? <span className="text-[var(--app-muted)]/70">{separator}</span> : null}
        {node}
      </span>
    );
  });
}
