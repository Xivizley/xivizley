// ============================================================
// XIVIZLEY — Affiliate + Traffic Stats (token-protected)
// app/api/aff/stats/route.ts
// Kullanım: /api/aff/stats?token=...&days=30
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getAffiliateStats } from '@/lib/affiliateStore';
import { getTrafficStats } from '@/lib/trafficStore';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const expected = process.env['AFF_STATS_TOKEN'];
  const token = req.nextUrl.searchParams.get('token');
  if (!expected || token !== expected) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const rawDays = Number(req.nextUrl.searchParams.get('days') || 30);
  const days = Number.isFinite(rawDays) ? rawDays : 30;

  try {
    const [affiliate, traffic] = await Promise.all([
      getAffiliateStats(days),
      getTrafficStats(days).catch(() => null),
    ]);
    return NextResponse.json(
      { ...affiliate, traffic },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ error: 'store_unavailable' }, { status: 503 });
  }
}
