'use client';

import { useEffect } from 'react';
import { getTaipeiDateKey } from '@/lib/analytics';

const SESSION_FLAG_KEY = 'ma-pv-recorded';
const VISITOR_DAY_KEY = 'ma-uv-day';

/**
 * 輕量無 Cookie 第一方訪客統計信標：
 * - 單一分頁階段僅送出一次 POST /api/analytics/collect
 * - 延遲至瀏覽器閒置期執行，對首屏 FCP / LCP 零影響
 */
export function TrafficTracker() {
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(SESSION_FLAG_KEY) === '1') return;
    } catch {
      /* ignore restricted storage */
    }

    const send = () => {
      let isNewVisitor = true;
      const todayKey = getTaipeiDateKey();
      try {
        if (window.sessionStorage.getItem(SESSION_FLAG_KEY) === '1') return;
        isNewVisitor = window.localStorage.getItem(VISITOR_DAY_KEY) !== todayKey;
        window.sessionStorage.setItem(SESSION_FLAG_KEY, '1');
        window.localStorage.setItem(VISITOR_DAY_KEY, todayKey);
      } catch {
        /* ignore restricted storage */
      }

      const payload = JSON.stringify({
        referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
        isNewVisitor,
      });

      void fetch('/api/analytics/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {
        /* silently ignore network drops or ad-blockers */
      });
    };

    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(send, { timeout: 2500 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timerId = globalThis.setTimeout(send, 1200);
    return () => globalThis.clearTimeout(timerId);
  }, []);

  return null;
}
