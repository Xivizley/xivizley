// ============================================================
// XIVIZLEY — Page View Endpoint
// app/api/track/view/route.ts
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import rateLimit from '@/lib/rateLimit';
import { getClientIp } from '@/lib/security/http';
import { isBot, recordView, visitorHash } from '@/lib/trafficStore';

export const dynamic = 'force-dynamic';

const limiter = rateLimit({ interval: 60 * 1000, uniqueTokenPerInterval: 2000 });

function clean(value: unknown, max: number, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
}

export async function POST(req: NextRequest) {
  try {
    const ua = req.headers.get('user-agent') || '';
    if (isBot(ua)) return new NextResponse(null, { status: 204 });

    const ip = getClientIp(req);
    try {
      await limiter.check(120, ip);
    } catch {
      return new NextResponse(null, { status: 429 });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return new NextResponse(null, { status: 204 });

    const path = clean(body.path, 128, '');
    if (!path.startsWith('/') || path.startsWith('/api')) {
      return new NextResponse(null, { status: 204 });
    }

    const day = new Date().toISOString().slice(0, 10);
    await recordView({
      path,
      visitor: visitorHash(ip, day),
      referrer: clean(req.headers.get('referer'), 200, '') || null,
    });

    return new NextResponse(null, { status: 204 });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
