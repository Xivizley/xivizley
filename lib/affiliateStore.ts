// ============================================================
// XIVIZLEY — Affiliate Click Store (server-only)
// lib/affiliateStore.ts
//
// Tablo ilk istekte kendini oluşturur (CREATE TABLE IF NOT EXISTS),
// böylece ayrı bir migration adımı gerekmez. Tablo hazır değilse
// tıklama kaydı sessizce atlanır; kullanıcı akışı etkilenmez.
// ============================================================

import { createHash } from 'crypto';
import { db } from '@/lib/db';
import type { PartnerId } from '@/lib/affiliate';

let ready: Promise<boolean> | null = null;

function ensureTable(): Promise<boolean> {
  if (!ready) {
    ready = (async () => {
      await db.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "AffiliateClick" (
          "id" BIGSERIAL PRIMARY KEY,
          "partner" TEXT NOT NULL,
          "placement" TEXT NOT NULL DEFAULT 'site',
          "page" TEXT NOT NULL DEFAULT '/',
          "visitor" TEXT,
          "referrer" TEXT,
          "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);
      await db.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "AffiliateClick_partner_createdAt_idx" ON "AffiliateClick" ("partner", "createdAt")`
      );
      await db.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "AffiliateClick_createdAt_idx" ON "AffiliateClick" ("createdAt")`
      );
      return true;
    })().catch(() => {
      ready = null;
      return false;
    });
  }
  return ready;
}

/** IP'yi günlük tuzla hash'ler — kişisel veri saklanmaz, tekil tıklama sayılır. */
export function visitorHash(ip: string, day: string): string {
  const salt = process.env['AFF_SALT'] || 'xivizley-aff-v1';
  return createHash('sha256').update(`${salt}:${day}:${ip}`).digest('hex').slice(0, 20);
}

export async function recordClick(input: {
  partner: PartnerId;
  placement: string;
  page: string;
  visitor: string;
  referrer?: string | null;
}): Promise<boolean> {
  if (!(await ensureTable())) return false;
  await db.$executeRaw`
    INSERT INTO "AffiliateClick" ("partner", "placement", "page", "visitor", "referrer")
    VALUES (${input.partner}, ${input.placement}, ${input.page}, ${input.visitor}, ${input.referrer ?? null})
  `;
  return true;
}

export interface AffStatsRow {
  partner: string;
  clicks: number;
  visitors: number;
}

export async function getAffiliateStats(days: number) {
  const ok = await ensureTable();
  if (!ok) throw new Error('affiliate store unavailable');
  const window = Math.max(1, Math.min(365, Math.floor(days)));

  const totals = await db.$queryRaw<AffStatsRow[]>`
    SELECT "partner",
           COUNT(*)::int AS "clicks",
           COUNT(DISTINCT "visitor")::int AS "visitors"
    FROM "AffiliateClick"
    WHERE "createdAt" >= now() - (${window}::text || ' days')::interval
      AND "placement" <> 'smoke-test'
    GROUP BY "partner"
    ORDER BY "clicks" DESC
  `;

  const byPlacement = await db.$queryRaw<{ partner: string; placement: string; clicks: number; visitors: number }[]>`
    SELECT "partner", "placement",
           COUNT(*)::int AS "clicks",
           COUNT(DISTINCT "visitor")::int AS "visitors"
    FROM "AffiliateClick"
    WHERE "createdAt" >= now() - (${window}::text || ' days')::interval
      AND "placement" <> 'smoke-test'
    GROUP BY "partner", "placement"
    ORDER BY "clicks" DESC
    LIMIT 100
  `;

  const byPage = await db.$queryRaw<{ page: string; clicks: number }[]>`
    SELECT "page", COUNT(*)::int AS "clicks"
    FROM "AffiliateClick"
    WHERE "createdAt" >= now() - (${window}::text || ' days')::interval
      AND "placement" <> 'smoke-test'
    GROUP BY "page"
    ORDER BY "clicks" DESC
    LIMIT 100
  `;

  const daily = await db.$queryRaw<{ day: string; partner: string; clicks: number }[]>`
    SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS "day",
           "partner", COUNT(*)::int AS "clicks"
    FROM "AffiliateClick"
    WHERE "createdAt" >= now() - (${window}::text || ' days')::interval
      AND "placement" <> 'smoke-test'
    GROUP BY 1, 2
    ORDER BY 1 ASC
  `;

  return { days: window, totals, byPlacement, byPage, daily };
}
