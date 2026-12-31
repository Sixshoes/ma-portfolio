import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: '典藏管理後台 | 馬遠榮副校長 Prof. Yuan-Ron Ma',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-[var(--admin-canvas)] text-[var(--admin-ink)]">
      <div aria-hidden="true" className="atlas-contour-bg pointer-events-none fixed inset-0 z-0" />
      <div aria-hidden="true" className="archival-paper-grain pointer-events-none fixed inset-0 z-0" />
      <div className="relative z-10 min-h-screen">{children}</div>
    </div>
  );
}
