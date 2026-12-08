// ============================================================
// XIVIZLEY — Site-wide constants (single source of truth)
// lib/constants/site.ts
//
// The canonical origin lives here so metadata, sitemap.xml,
// robots.txt, security.txt and JSON-LD can never disagree about
// the domain (a stale SEO host silently splits ranking signals).
// ============================================================

/** Production origin. No trailing slash. */
export const SITE_URL = 'https://xivizley.com.tr';

/** Brand name used in titles and structured data. */
export const SITE_NAME = 'XIVIZLEY';

/** hreflang values — BCP-47 tags, matched verbatim by crawlers. */
export const SITE_HREFLANG = {
  tr: 'tr-TR',
  en: 'en-US',
  xDefault: 'x-default',
} as const;

/**
 * Pages that exist in both Turkish and English. Only these routes may
 * declare hreflang alternates; every other page is Turkish-only and must
 * stay self-canonical (see lib/metadata.ts → buildAlternates).
 */
export const TRANSLATED_PAIRS = {
  home: { tr: '/', en: '/en' },
  benchmark: { tr: '/benchmark', en: '/en/benchmark' },
  press: { tr: '/press', en: '/en/press' },
  pricing: { tr: '/pricing', en: '/en/pricing' },
} as const;

/** Turns an app-relative path into an absolute URL on the canonical host. */
export function absoluteUrl(path: string = '/'): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
