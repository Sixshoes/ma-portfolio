import { NextResponse } from 'next/server';
import { ANALYTICS_DAILY_COLLECTION } from '@/lib/constants';
import {
  classifyDeviceFromUA,
  encodeReferrerKey,
  getTaipeiDateKey,
  isBotUserAgent,
  normalizeCountryCode,
} from '@/lib/analytics';

export const dynamic = 'force-dynamic';

type CollectPayload = {
  referrer?: unknown;
  isNewVisitor?: unknown;
};

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;

  let originHost = '';
  try {
    originHost = new URL(origin).hostname.toLowerCase();
  } catch {
    return false;
  }

  if (originHost === 'localhost' || originHost === '127.0.0.1') {
    return true;
  }

  const reqHostHeader =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '';
  const reqHost = reqHostHeader.split(',')[0]?.trim().split(':')[0]?.toLowerCase() ?? '';
  return Boolean(reqHost && originHost === reqHost);
}

/**
 * 第一方隱私友善流量收集端點：
 * 僅讀取 Vercel 內建 x-vercel-ip-country 與 User-Agent 彙總計數至 Firestore analyticsDaily/{YYYY-MM-DD}，
 * 不儲存 IP 位址、Cookie 或任何個人識別資料。
 */
export async function POST(request: Request) {
  const userAgent = request.headers.get('user-agent') ?? '';
  if (isBotUserAgent(userAgent)) {
    return new Response(null, { status: 204 });
  }

  if (!isAllowedOrigin(request)) {
    return NextResponse.json({ ok: false, error: 'Forbidden origin.' }, { status: 403 });
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > 4096) {
    return NextResponse.json({ ok: false, error: 'Payload too large.' }, { status: 413 });
  }

  let body: CollectPayload = {};
  try {
    const raw = await request.text();
    if (raw.length > 4096) {
      return NextResponse.json({ ok: false, error: 'Payload too large.' }, { status: 413 });
    }
    if (raw.trim()) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        body = parsed as CollectPayload;
      }
    }
  } catch {
    body = {};
  }

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  if (!projectId) {
    return NextResponse.json(
      { ok: false, skipped: 'unconfigured' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const reqHostHeader =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '';
  const ownHosts = [
    reqHostHeader.split(',')[0]?.trim() ?? '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL ?? '',
    process.env.NEXT_PUBLIC_SITE_URL ?? '',
  ].filter(Boolean);

  const rawReferrer = typeof body.referrer === 'string' ? body.referrer : '';
  const isNewVisitor = body.isNewVisitor === true;
  const device = classifyDeviceFromUA(userAgent);
  const country = normalizeCountryCode(request.headers.get('x-vercel-ip-country'));
  const referrerKey = encodeReferrerKey(rawReferrer, ownHosts);
  const dateKey = getTaipeiDateKey();

  const docPath = `projects/${encodeURIComponent(
    projectId,
  )}/databases/(default)/documents/${ANALYTICS_DAILY_COLLECTION}/${dateKey}`;

  const commitUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId,
  )}/databases/(default)/documents:commit`;

  const commitBody = {
    writes: [
      {
        transform: {
          document: docPath,
          fieldTransforms: [
            { fieldPath: 'pageviews', increment: { integerValue: '1' } },
            { fieldPath: 'visitors', increment: { integerValue: isNewVisitor ? '1' : '0' } },
            { fieldPath: `devices.${device}`, increment: { integerValue: '1' } },
            { fieldPath: `countries.${country}`, increment: { integerValue: '1' } },
            { fieldPath: `referrers.${referrerKey}`, increment: { integerValue: '1' } },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      },
    ],
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(commitUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(commitBody),
      cache: 'no-store',
      signal: controller.signal,
    });

    if (res.status === 403 || res.status === 401) {
      return NextResponse.json(
        { ok: false, reason: 'rules_pending', dateKey },
        { status: 202, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, reason: 'firestore_error', status: res.status },
        { status: 202, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      { ok: true, dateKey, device, country, referrerKey },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, reason: 'network_error' },
      { status: 202, headers: { 'Cache-Control': 'no-store' } },
    );
  } finally {
    clearTimeout(timer);
  }
}
