// ============================================================
// XIVIZLEY — Affiliate Link Attribution
// lib/affiliate.ts
//
// Tek kaynak: iş ortağı (affiliate) URL'leri + UTM etiketleme.
// Amaç: ortakların kendi panellerinde XIVIZLEY trafiğini görebilmesi
// ve tıklamaların reklam yerleşimine kadar izlenebilmesi.
// ============================================================

export type PartnerId = 'oweb' | 'hosting';

export interface PartnerMeta {
  id: PartnerId;
  name: string;
  baseUrl: string;
  accent: string;
  priceFrom: string;
}

export const PARTNERS: Record<PartnerId, PartnerMeta> = {
  oweb: {
    id: 'oweb',
    name: 'OWEB TR Cloud',
    baseUrl: 'https://www.oweb.net.tr/aff.php?aff=975',
    accent: '#00F2FE',
    priceFrom: '₺149',
  },
  hosting: {
    id: 'hosting',
    name: 'Hosting.com.tr',
    baseUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
    accent: '#8B5CF6',
    priceFrom: '₺169',
  },
};

/** URL'den iş ortağını çıkarır (aff.php linkleri için). */
export function partnerOfUrl(url: string): PartnerId | null {
  try {
    const host = new URL(url, 'https://xivizley.com.tr').hostname;
    if (host.endsWith('oweb.net.tr')) return 'oweb';
    if (host.endsWith('hosting.com.tr')) return 'hosting';
  } catch {
    // geçersiz URL → izlenmez
  }
  return null;
}

/**
 * Affiliate URL'ine UTM ekler. Ortakların panelinde "xivizley" kaynağı
 * olarak görünür; mevcut parametreler korunur.
 */
export function withAttribution(url: string, placement: string): string {
  try {
    const u = new URL(url, 'https://xivizley.com.tr');
    if (!u.searchParams.has('utm_source')) u.searchParams.set('utm_source', 'xivizley');
    if (!u.searchParams.has('utm_medium')) u.searchParams.set('utm_medium', 'affiliate');
    if (!u.searchParams.has('utm_campaign')) u.searchParams.set('utm_campaign', placement || 'site');
    return u.toString();
  } catch {
    return url;
  }
}

/** Yerleşim bilgisiyle hazır affiliate linki üretir. */
export function affiliateLink(partner: PartnerId, placement: string): string {
  return withAttribution(PARTNERS[partner].baseUrl, placement);
}
