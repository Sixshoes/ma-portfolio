export type DeviceBucket = 'desktop' | 'mobile' | 'tablet';

export type DailyTrafficDoc = {
  date: string;
  pageviews: number;
  visitors: number;
  devices: Partial<Record<DeviceBucket, number>>;
  countries: Record<string, number>;
  referrers: Record<string, number>;
  updatedAt?: string;
};

export type TrafficBreakdownItem = {
  key: string;
  label: string;
  code?: string;
  count: number;
  pct: number;
};

export type TrafficDailyPoint = {
  date: string;
  shortLabel: string;
  pageviews: number;
  visitors: number;
};

export type TrafficSummary = {
  rangeDays: number;
  totalPageviews: number;
  totalVisitors: number;
  prevPeriodPageviews: number;
  deltaPct: number | null;
  todayPageviews: number;
  todayVisitors: number;
  topCountry: TrafficBreakdownItem | null;
  internationalPct: number;
  dailySeries: TrafficDailyPoint[];
  countries: TrafficBreakdownItem[];
  referrers: TrafficBreakdownItem[];
  devices: Array<{ key: DeviceBucket; label: string; count: number; pct: number }>;
};

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|bingpreview|lighthouse|pagespeed|headlesschrome|puppeteer|playwright|phantomjs|curl|wget|python-requests|python-urllib|axios|node-fetch|go-http-client|uptime|pingdom|statuscake|datadog|semrush|ahrefs|mj12bot|dotbot|yandex|baiduspider|duckduckbot|applebot|bytespider|gptbot|claudebot|anthropic/i;

const COUNTRY_ZH_OVERRIDES: Record<string, string> = {
  TW: '台灣',
  US: '美國',
  JP: '日本',
  CN: '中國',
  HK: '香港',
  MO: '澳門',
  SG: '新加坡',
  MY: '馬來西亞',
  GB: '英國',
  DE: '德國',
  FR: '法國',
  CA: '加拿大',
  AU: '澳洲',
  KR: '韓國',
  IN: '印度',
  NL: '荷蘭',
  CH: '瑞士',
  SE: '瑞典',
  IT: '義大利',
  ES: '西班牙',
  VN: '越南',
  TH: '泰國',
  ID: '印尼',
  PH: '菲律賓',
  UNKNOWN: '未識別或本機',
};

const regionDisplayNames = (() => {
  try {
    return new Intl.DisplayNames(['zh-Hant-TW', 'zh-Hant'], { type: 'region' });
  } catch {
    return null;
  }
})();

export function isBotUserAgent(ua: string): boolean {
  const trimmed = ua.trim();
  if (!trimmed || trimmed.length < 12) return true;
  return BOT_UA_PATTERN.test(trimmed);
}

export function classifyDeviceFromUA(ua: string): DeviceBucket {
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    return 'tablet';
  }
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

export function normalizeCountryCode(raw: string | null | undefined): string {
  const code = (raw ?? '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(code)) return code;
  return 'UNKNOWN';
}

export function getCountryLabelZh(code: string): string {
  const normalized = normalizeCountryCode(code);
  const override = COUNTRY_ZH_OVERRIDES[normalized];
  if (override) return override;
  if (regionDisplayNames) {
    try {
      const resolved = regionDisplayNames.of(normalized);
      if (resolved && resolved !== normalized) return resolved;
    } catch {
      /* ignore invalid region codes */
    }
  }
  return normalized;
}

export function encodeReferrerKey(rawHostOrUrl: string, ownHosts: string[] = []): string {
  const raw = rawHostOrUrl.trim();
  if (!raw) return 'direct';

  let hostname = '';
  try {
    const parsed = raw.includes('://') ? new URL(raw) : new URL(`https://${raw}`);
    hostname = parsed.hostname.toLowerCase();
  } catch {
    return 'direct';
  }

  hostname = hostname.replace(/^www\./, '').replace(/\.$/, '');
  if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'direct';
  }

  const normalizedOwn = ownHosts
    .map((h) => h.trim().toLowerCase().replace(/:\d+$/, '').replace(/^www\./, ''))
    .filter(Boolean);
  if (normalizedOwn.includes(hostname)) {
    return 'direct';
  }

  // Firestore map key 內避免 '.' 被解讀為巢狀路徑，改以 '__' 編碼
  const safe = hostname
    .replace(/\./g, '__')
    .replace(/[^a-z0-9_-]/g, '')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 48);

  if (!safe || !/^[a-z0-9_-]{1,48}$/.test(safe)) return 'direct';
  return safe;
}

export function decodeReferrerKey(key: string): string {
  if (!key || key === 'direct') return '直接造訪或書籤';
  return key.replace(/__/g, '.');
}

export function getTaipeiDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function buildLastNDaysKeys(days: number, now: Date = new Date()): string[] {
  const count = Math.max(1, Math.floor(days));
  const todayKey = getTaipeiDateKey(now);
  const [y, m, d] = todayKey.split('-').map(Number);
  const baseUtc = Date.UTC(y, m - 1, d);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(baseUtc - i * 86_400_000);
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    out.push(`${yy}-${mm}-${dd}`);
  }
  return out;
}

function toSafeCount(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
}

function buildBreakdown(
  counts: Record<string, number>,
  total: number,
  labelFn: (key: string) => string,
  includeCode = false,
  limit = 8,
): TrafficBreakdownItem[] {
  const denom = total > 0 ? total : 1;
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([key, count]) => ({
      key,
      label: labelFn(key),
      ...(includeCode ? { code: key } : {}),
      count,
      pct: Math.round((count / denom) * 1000) / 10,
    }));
}

export function aggregateDailyTraffic(
  docs: DailyTrafficDoc[],
  rangeDays: number,
  now: Date = new Date(),
): TrafficSummary {
  const byDate = new Map<string, DailyTrafficDoc>();
  for (const doc of docs) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(doc.date)) {
      byDate.set(doc.date, doc);
    }
  }

  const allKeys = buildLastNDaysKeys(rangeDays * 2, now);
  const prevKeys = allKeys.slice(0, rangeDays);
  const activeKeys = allKeys.slice(rangeDays);
  const todayKey = activeKeys[activeKeys.length - 1] ?? getTaipeiDateKey(now);

  let prevPeriodPageviews = 0;
  for (const k of prevKeys) {
    prevPeriodPageviews += toSafeCount(byDate.get(k)?.pageviews);
  }

  let totalPageviews = 0;
  let totalVisitors = 0;
  const deviceCounts: Record<DeviceBucket, number> = { desktop: 0, mobile: 0, tablet: 0 };
  const countryCounts: Record<string, number> = {};
  const referrerCounts: Record<string, number> = {};

  const dailySeries: TrafficDailyPoint[] = activeKeys.map((date) => {
    const row = byDate.get(date);
    const pv = toSafeCount(row?.pageviews);
    const uv = toSafeCount(row?.visitors);
    totalPageviews += pv;
    totalVisitors += uv;

    if (row?.devices) {
      deviceCounts.desktop += toSafeCount(row.devices.desktop);
      deviceCounts.mobile += toSafeCount(row.devices.mobile);
      deviceCounts.tablet += toSafeCount(row.devices.tablet);
    }

    if (row?.countries) {
      for (const [cKey, cVal] of Object.entries(row.countries)) {
        const n = toSafeCount(cVal);
        if (n > 0) {
          countryCounts[cKey] = (countryCounts[cKey] ?? 0) + n;
        }
      }
    }

    if (row?.referrers) {
      for (const [rKey, rVal] of Object.entries(row.referrers)) {
        const n = toSafeCount(rVal);
        if (n > 0) {
          referrerCounts[rKey] = (referrerCounts[rKey] ?? 0) + n;
        }
      }
    }

    return {
      date,
      shortLabel: date.slice(5).replace('-', '/'),
      pageviews: pv,
      visitors: uv,
    };
  });

  const todayRow = byDate.get(todayKey);
  const todayPageviews = toSafeCount(todayRow?.pageviews);
  const todayVisitors = toSafeCount(todayRow?.visitors);

  const deltaPct =
    prevPeriodPageviews > 0
      ? Math.round(((totalPageviews - prevPeriodPageviews) / prevPeriodPageviews) * 1000) / 10
      : null;

  const countries = buildBreakdown(countryCounts, totalPageviews, getCountryLabelZh, true, 8);
  const referrers = buildBreakdown(referrerCounts, totalPageviews, decodeReferrerKey, false, 8);

  const deviceTotal = deviceCounts.desktop + deviceCounts.mobile + deviceCounts.tablet;
  const deviceDenom = deviceTotal > 0 ? deviceTotal : 1;
  const devices: TrafficSummary['devices'] = [
    {
      key: 'desktop',
      label: '電腦桌機',
      count: deviceCounts.desktop,
      pct: Math.round((deviceCounts.desktop / deviceDenom) * 1000) / 10,
    },
    {
      key: 'mobile',
      label: '行動手機',
      count: deviceCounts.mobile,
      pct: Math.round((deviceCounts.mobile / deviceDenom) * 1000) / 10,
    },
    {
      key: 'tablet',
      label: '平板裝置',
      count: deviceCounts.tablet,
      pct: Math.round((deviceCounts.tablet / deviceDenom) * 1000) / 10,
    },
  ];

  const twCount = countryCounts.TW ?? 0;
  const knownCountryTotal = Object.entries(countryCounts)
    .filter(([k]) => k !== 'UNKNOWN')
    .reduce((sum, [, v]) => sum + v, 0);
  const internationalPct =
    knownCountryTotal > 0
      ? Math.round(((knownCountryTotal - twCount) / knownCountryTotal) * 1000) / 10
      : 0;

  return {
    rangeDays,
    totalPageviews,
    totalVisitors,
    prevPeriodPageviews,
    deltaPct,
    todayPageviews,
    todayVisitors,
    topCountry: countries[0] ?? null,
    internationalPct,
    dailySeries,
    countries,
    referrers,
    devices,
  };
}
