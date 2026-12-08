// ============================================================
// XIVIZLEY — Affiliate Click Endpoint
// app/api/aff/click/route.ts
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import rateLimit from '@/lib/rateLimit';
import { getClientIp } from '@/lib/security/http';
import { recordClick, visitorHash } from '@/lib/affiliateStore';
import { partnerOfUrl } from '@/lib/affiliate';

export const dynamic = 'force-dynamic';

const limiter = rateLimit({ interval: 60 * 1000, uniqueTokenPerInterval: 2000 });
const PARTNERS = new Set(['oweb', 'hosting']);

function clean(value: unknown, max: number, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    try {
      await limiter.check(40, ip);
    } catch {
      return new NextResponse(null, { status: 429 });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return new NextResponse(null, { status: 204 });

    const partnerRaw = clean(body.partner, 16, '');
    const partner = PARTNERS.has(partnerRaw)
      ? (partnerRaw as 'oweb' | 'hosting')
      : partnerOfUrl(clean(body.href, 400, ''));
    if (!partner) return new NextResponse(null, { status: 204 });

    const day = new Date().toISOString().slice(0, 10);
    await recordClick({
      partner,
      placement: clean(body.placement, 64, 'site'),
      page: clean(body.page, 128, '/'),
      visitor: visitorHash(ip, day),
      referrer: clean(req.headers.get('referer'), 200, '') || null,
    });

    return new NextResponse(null, { status: 204 });
  } catch {
    // izleme hatası kullanıcıyı etkilemez
    return new NextResponse(null, { status: 204 });
  }
}
