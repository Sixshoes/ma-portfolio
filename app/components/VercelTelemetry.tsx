'use client';

import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

/**
 * 掛載 Vercel 官方零 Cookie 流量分析與 Core Web Vitals 監測。
 * 自動排除 /admin 後台編輯路徑，確保管理操作不灌水公開瀏覽人次。
 */
export function VercelTelemetry() {
  return (
    <>
      <Analytics
        beforeSend={(event) => {
          try {
            const url = new URL(event.url);
            if (url.pathname.startsWith('/admin')) return null;
          } catch {
            if (event.url.includes('/admin')) return null;
          }
          return event;
        }}
      />
      <SpeedInsights />
    </>
  );
}
