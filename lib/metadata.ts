// ============================================================
// XIVIZLEY — SEO & OpenGraph Configuration (Top-Ranking Engine)
// lib/metadata.ts
// ============================================================

import type { Metadata, Viewport } from 'next';
import { PLATFORM_STATS } from '@/lib/constants/stats';
import { SITE_HREFLANG, SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/constants/site';

/**
 * Canonical + hreflang builder.
 *
 * Passing only `path` yields a self-canonical tag, which is what a Turkish-only
 * page needs. Passing `pair` (only for routes that really have an English
 * counterpart, see TRANSLATED_PAIRS) adds the hreflang cluster.
 *
 * Never put `alternates` on a *layout* that wraps many routes: Next.js inherits
 * layout metadata into children, so every child would claim the parent URL as
 * its canonical (that bug made /about and /suite look like homepage duplicates).
 */
export function buildAlternates(
  path: string,
  pair?: { tr: string; en: string }
): NonNullable<Metadata['alternates']> {
  const canonical = absoluteUrl(path);
  if (!pair) return { canonical };

  return {
    canonical,
    languages: {
      [SITE_HREFLANG.tr]: absoluteUrl(pair.tr),
      [SITE_HREFLANG.en]: absoluteUrl(pair.en),
      [SITE_HREFLANG.xDefault]: absoluteUrl(pair.en),
    },
  };
}

export const siteViewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#090514',
};

export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // NOTE: `alternates` is deliberately NOT set here. Layout metadata is
  // inherited by every child route, so a root canonical made /about, /suite,
  // /destek... declare the homepage as canonical. Each route now sets its own
  // canonical via buildAlternates() (home page included, app/page.tsx).
  title: {
    template: `%s | ${SITE_NAME}`,
    default: 'XIVIZLEY — Görsel Self-Host & Docker Mimari Tasarımı',
  },
  description: PLATFORM_STATS.taglineTr,
  keywords: [
    // XIVIZLEY Ecosystem Pillars
    'xivizley',
    'xivizley architech',
    'xivizley space',
    'xivizley engine',
    'xivizley sentinel',
    // Global & English High-Intent Search
    'docker compose generator',
    'visual docker compose builder',
    'docker compose gui',
    'homelab architecture builder',
    'docker port conflict resolver',
    'din en 61082-1 architecture spec',
    'visual homelab designer',
    'supabase self hosted docker compose',
    'pterodactyl docker compose',
    'rustdesk relay docker compose',
    'searxng docker compose template',
    'n8n workflow docker compose',
    // Core Product & Self-Host TR
    'self-host',
    'self-hosting',
    'self-hosted uygulamalar',
    'homelab',
    'docker compose oluşturucu',
    'görsel docker compose',
    'docker mimarisi tasarlama',
    'vds sunucu kurma',
    'vds docker kurulumu',
    'port çakışması çözümü',
    'türkiye vds',
    'bulut sunucu kurma',
    'otomatik docker kurulumu',
    '10 gbps vds türkiye',
    // New & Trending Modules
    'immich docker kurulumu',
    'google fotoğraflar alternatifi',
    'paperless-ngx kurulumu ve ocr',
    'home assistant docker setup',
    'ghost cms docker compose',
    'pocketbase self hosted',
    'gitea github alternatifi kurma',
    'minio s3 object storage docker',
    'grafana prometheus sunucu izleme',
    'rustdesk server kurma uzak masaüstü',
    // Core Services
    'nextcloud docker kurulumu',
    'pihole docker setup',
    'uptime kuma kurulumu',
    'vaultwarden şifre kasası',
    'portainer ce kurulumu',
    'nginx proxy manager rehberi',
    'mail sunucusu kurma docker',
    'wireguard vpn kurulumu',
    'glances sistem izleme',
    'plex medya sunucusu',
    'jellyfin docker türkçe',
    // Commercial Partners
    'oweb tr cloud',
    'oweb vds',
    'oweb bulut sunucu',
    'oweb 10 gbps port',
    'odeaweb vds',
    'odeaweb bulut sunucu',
    'hosting.com.tr vps',
    'hosting.com.tr vds ultra',
    // English & Global SEO
    'visual self-hosted architect',
    'docker compose visual builder',
    'port conflict resolver',
    'self-hosted stack generator',
    '1-click vds deploy',
    'docker compose auto layout',
    'open source self-hosting manager',
  ],
  authors: [{ name: 'Alperen | XIVIZLEY', url: absoluteUrl('/') }],
  creator: 'Alperen (XIVIZLEY)',
  publisher: 'XIVIZLEY Cloud & Self-Host Platform',
  category: 'technology',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    title: 'XIVIZLEY — Görsel Self-Host & Docker Mimari Tasarımı',
    description: PLATFORM_STATS.taglineTr,
    url: absoluteUrl('/'),
    siteName: SITE_NAME,
    locale: 'tr_TR',
    type: 'website',
    images: [
      {
        url: absoluteUrl('/api/og'),
        width: 1200,
        height: 630,
        alt: 'XIVIZLEY — Görsel Self-Host & Docker Mimari Tasarımı',
      },
      {
        url: absoluteUrl('/og.png'),
        width: 1200,
        height: 630,
        alt: 'XIVIZLEY — Görsel Self-Host Mimarı',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'XIVIZLEY — Görsel Self-Host & Docker Mimari Tasarımı',
    description: PLATFORM_STATS.taglineTr,
    creator: '@xivizley',
    images: [absoluteUrl('/api/og')],
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48', type: 'image/x-icon' },
      { url: '/icon.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};
