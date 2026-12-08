// ============================================================
// XIVIZLEY — First-party Traffic Counter (server-only)
// lib/trafficStore.ts
//
// Neden: affiliate tıklaması "0" görünüyor ama ziyaretçi sayısı da
// bilinmiyordu. Bu tablo, ortaklara "X ziyaret → Y tıklama" diyebilmek
// için sayfa görüntülemesi tutar. Kişisel veri saklanmaz; IP günlük
// tuzla hash'lenir.
//
// Tablo ilk istekte kendini oluşturur; migration adımı gerekmez.
// ============================================================

import { createHash } from 'crypto';
import { db } from '@/lib/db';

let ready: Promise<boolean> | null = null;

function ensureTable(): Promise<boolean> {
  if (!ready) {
    ready = (async () => {
      await db.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "PageView" (
          "id" BIGSERIAL PRIMARY KEY,
          "path" TEXT NOT NULL,
          "visitor" TEXT,
          "referrer" TEXT,
          "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);
      await db.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "PageView_createdAt_idx" ON "PageView" ("createdAt")`
      );
      return true;
    })().catch(() => {
      ready = null;
      return false;
    });
  }
  return ready;
}

export function visitorHash(ip: string, day: string): string {
  const salt = process.env['AFF_SALT'] || 'xivizley-aff-v1';
  return createHash('sha256').update(`${salt}:view:${day}:${ip}`).digest('hex').slice(0, 20);
}

/** Bilinen botlar ziyaretçi sayısına karışmasın. */
export function isBot(userAgent: string): boolean {
  return /bot|crawler|spider|crawling|preview|headless|monitor|curl|wget|python-requests|axios/i.test(
    userAgent
  );
}

export async function recordView(input: {
  path: string;
  visitor: string;
  referrer?: string | null;
}): Promise<boolean> {
  if (!(await ensureTable())) return false;
  await db.$executeRaw`
    INSERT INTO "PageView" ("path", "visitor", "referrer")
    VALUES (${input.path}, ${input.visitor}, ${input.referrer ?? null})
  `;
  return true;
}

export async function getTrafficStats(days: number) {
  const ok = await ensureTable();
  if (!ok) throw new Error('traffic store unavailable');
  const window = Math.max(1, Math.min(365, Math.floor(days)));

  const totals = await db.$queryRaw<{ views: number; visitors: number }[]>`
    SELECT COUNT(*)::int AS "views",
           COUNT(DISTINCT "visitor")::int AS "visitors"
    FROM "PageView"
    WHERE "createdAt" >= now() - (${window}::text || ' days')::interval
  `;

  const topPages = await db.$queryRaw<{ path: string; views: number; visitors: number }[]>`
    SELECT "path",
           COUNT(*)::int AS "views",
           COUNT(DISTINCT "visitor")::int AS "visitors"
    FROM "PageView"
    WHERE "createdAt" >= now() - (${window}::text || ' days')::interval
    GROUP BY "path"
    ORDER BY "views" DESC
    LIMIT 15
  `;

  const daily = await db.$queryRaw<{ day: string; views: number }[]>`
    SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS "day",
           COUNT(*)::int AS "views"
    FROM "PageView"
    WHERE "createdAt" >= now() - (${window}::text || ' days')::interval
    GROUP BY 1
    ORDER BY 1 ASC
  `;

  const referrers = await db.$queryRaw<{ referrer: string; views: number }[]>`
    SELECT COALESCE(NULLIF("referrer", ''), '(direct)') AS "referrer", COUNT(*)::int AS "views"
    FROM "PageView"
    WHERE "createdAt" >= now() - (${window}::text || ' days')::interval
    GROUP BY 1
    ORDER BY "views" DESC
    LIMIT 10
  `;

  return { days: window, totals: totals[0] ?? { views: 0, visitors: 0 }, topPages, daily, referrers };
}
