// ============================================================
// XIVIZLEY — Prisma Client (lazy singleton)
// lib/db.ts
//
// - No hardcoded credentials. DATABASE_URL comes from the
//   environment (.env.local locally, hosting env in production).
// - The connection is created on FIRST QUERY, not at import time,
//   so `next build` and DB-less routes (e.g. /feed) keep working
//   when no database is configured.
// - Hot-reload safe via the global cache pattern.
// Only used in API routes and Server Components — never in
// client components.
// ============================================================

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * TLS is governed by the `sslmode` in the connection string, which keeps
 * certificate verification ON. Self-signed setups can opt out explicitly
 * with DATABASE_SSL=no-verify (see .env.example) — never by default.
 */
function createPool(connectionString: string): Pool {
  if (process.env['DATABASE_SSL'] === 'no-verify') {
    return new Pool({ connectionString, ssl: { rejectUnauthorized: false } });
  }
  return new Pool({ connectionString });
}

function createClient(): PrismaClient {
  const connectionString = process.env['DATABASE_URL'];

  if (!connectionString) {
    throw new Error(
      '[db] DATABASE_URL is not set. Copy .env.example to .env.local and point it at a PostgreSQL ' +
        'database, or configure DATABASE_URL in your hosting provider. Persistence-backed features ' +
        '(/feed, /api/architectures, /api/run/[id]) stay unavailable until it is configured.'
    );
  }

  return new PrismaClient({
    adapter: new PrismaPg(createPool(connectionString)),
    log: process.env['NODE_ENV'] === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });
}

let localClient: PrismaClient | undefined;

function getClient(): PrismaClient {
  if (globalForPrisma.prisma) return globalForPrisma.prisma;
  if (!localClient) {
    localClient = createClient();
    if (process.env['NODE_ENV'] !== 'production') globalForPrisma.prisma = localClient;
  }
  return localClient;
}

/**
 * Lazy proxy around PrismaClient: importing this module never throws, and the
 * real client (plus its connection pool) is only built when a query runs.
 * Methods are bound to the real client so Prisma internals keep their `this`.
 */
export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient();
    const value = Reflect.get(client, property) as unknown;
    return typeof value === 'function'
      ? (value as (...args: unknown[]) => unknown).bind(client)
      : value;
  },
});

