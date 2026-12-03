// ============================================================
// XIVIZLEY — Prisma Client Singleton
// lib/db.ts
//
// Prevents multiple Prisma Client instances during Next.js
// hot-reload in development (global cache pattern).
// Only used in API routes and Server Components — never in
// client components.
// ============================================================

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Bağlantı adresi yalnızca ortamdan gelir. (Önceden buraya gömülü bir Neon
// kimlik bilgisi vardı; public repo olduğu için sızdı ve kaldırıldı.)
const connectionString = process.env['DATABASE_URL'] ?? '';

// Self-hosted postgres (compose servis adı 'postgres', localhost/127.0.0.1) TLS
// sunmuyor. node-postgres'e ssl nesnesi verilirse TLS zorunlu olur ve TLS'siz
// sunucuya bağlantı "does not support SSL connections" ile düşer. Uzak yönetilen
// sağlayıcılar (Neon vb.) ise TLS istiyor: yalnız onlarda ssl açıyoruz.
const isPrivateHost = /^postgres(ql)?:\/\/[^@]*@(postgres|localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//.test(
  connectionString
);

const pool = new Pool({
  connectionString,
  ...(connectionString && !isPrivateHost ? { ssl: { rejectUnauthorized: false } } : {}),
});
const adapter = new PrismaPg(pool);

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env['NODE_ENV'] === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env['NODE_ENV'] !== 'production') globalForPrisma.prisma = db;
