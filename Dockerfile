# Multi-stage Dockerfile for XIVIZLEY Platform (Self-Hosted)
# Node.js 22 Alpine: Prisma 7 ve zincirleme bağımlılıkları Node >= 22 istiyor.
# (Next 16 Node 22 ile uyumlu; Node 20'de "unsupported engine" uyarısı vardı.)

FROM node:22-alpine AS base
WORKDIR /app
RUN apk add --no-cache libc6-compat
# pnpm sürümü sabit: "pnpm@latest" her major atladığında build kırılıyor
# (pnpm 12, onaysız bağımlılık build script'lerini hata saymaya başladı).
RUN corepack enable && corepack prepare pnpm@12.26.0 --activate

# 1. Install dependencies
FROM base AS deps
COPY package.json pnpm-lock.yaml ./
COPY prisma ./prisma
# pnpm 12, onay verilmeyen build script'lerinde ERR_PNPM_IGNORED_BUILDS ile duruyor.
# Onay listesi yalnızca imaj içinde tanımlanır; repo'daki pnpm/npm davranışı
# (Vercel, yerel geliştirme) değişmez.
RUN printf '%s\n' \
      'strictDepBuilds: false' \
      'allowBuilds:' \
      '  prisma: true' \
      "  '@prisma/engines': true" \
      '  esbuild: true' \
      '  core-js: true' \
      '  unrs-resolver: true' \
      > pnpm-workspace.yaml
RUN pnpm install --frozen-lockfile

# 2. Build application
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
RUN npx prisma generate
RUN pnpm build

# 3. Production runner
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
# Prisma CLI önbelleğini yazabilmesi için yazılabilir bir HOME gerekli.
RUN mkdir -p /home/nextjs && chown nextjs:nodejs /home/nextjs
ENV HOME=/home/nextjs

# --chown şart: ISR/revalidate eden sayfalar (.next/server/app/*.html) ve
# .next/cache çalışma anında yazılıyor. root sahipli kopyalanınca
# "EACCES: permission denied, open '/app/.next/server/app/feed.html'" çıkıyor.
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
# Prisma v7 veritabanı adresini bu dosyadan okuyor (db push için şart).
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts

USER nextjs

EXPOSE 3000

# Suite compose'u boş bir postgres ile geliyor: şema tabloları olmadan
# NextAuth oturum yazamıyor, DB kullanan sayfalar 500/502 dönüyor.
# db push idempotent: şemayı veritabanıyla eşitler.
# NOT: Prisma 7'de `db push` bayrakları yalnızca --accept-data-loss /
# --force-reset / --config / --schema / --url. `--skip-generate` kaldırıldı;
# verilirse CLI bilinmeyen bayrak diye help basıp exit 1 veriyor (panel
# tablolar oluşmadan açılıyordu).
# Hata fatal değil: uyarı basılıp panel yine ayağa kalkıyor.
CMD ["sh", "-c", "npx prisma db push || echo '[hub] UYARI: Prisma semasi esitlenemedi (yukariya bak)'; exec node node_modules/next/dist/bin/next start"]
