// ============================================================
// XIVIZLEY — Official Sponsors & Commercial Partner Config
// lib/config/sponsors.ts
// ============================================================

import { isCommercialAdsDisabled } from '@/lib/utils/adPolicy';

export interface SponsorItem {
  id: string;
  name: string;
  fullName: string;
  url: string;
  affiliateUrl: string;
  role: string;
  roleEn: string;
  badge: string;
  accentColor: string;
  enabled: boolean;
  recommendedTiers?: {
    minRamGB: number;
    planName: string;
    specs: string;
    estPrice?: string;
    purchaseUrl: string;
  }[];
}

export const SPONSORS: Record<string, SponsorItem> = {
  odeaweb: {
    id: 'odeaweb',
    name: 'OWEB',
    fullName: 'OWEB Bilişim Teknolojileri (TR Cloud)',
    url: 'https://www.oweb.net.tr/tr-cloud-sunucu.php?utm_source=xivizley&utm_medium=sponsor',
    affiliateUrl: 'https://www.oweb.net.tr/aff.php?aff=975',
    role: 'Doğrulanan Altyapı Partneri (OWEB TR Cloud & 10 Gbit/s Datacenter NVMe)',
    roleEn: 'Verified Infrastructure Partner (OWEB TR Cloud & 10 Gbit/s Datacenter NVMe)',
    badge: 'Doğrulanan Altyapı Partneri (10 Gbps NVMe)',
    accentColor: '#00F2FE',
    enabled: true,
    recommendedTiers: [
      {
        minRamGB: 2,
        planName: 'OWEB TR Cloud C1',
        specs: '2 GB DDR4 RAM • 2 vCPU • 40 GB NVMe • 10 Gbps Port',
        estPrice: '₺149 / ay',
        purchaseUrl: 'https://www.oweb.net.tr/aff.php?aff=975',
      },
      {
        minRamGB: 4,
        planName: 'OWEB TR Cloud C2',
        specs: '4 GB DDR4 RAM • 4 vCPU • 80 GB NVMe • 10 Gbps Port',
        estPrice: '₺249 / ay',
        purchaseUrl: 'https://www.oweb.net.tr/aff.php?aff=975',
      },
      {
        minRamGB: 8,
        planName: 'OWEB TR Cloud C3',
        specs: '8 GB DDR4 RAM • 6 vCPU • 120 GB NVMe • 10 Gbps Port',
        estPrice: '₺449 / ay',
        purchaseUrl: 'https://www.oweb.net.tr/aff.php?aff=975',
      },
      {
        minRamGB: 16,
        planName: 'OWEB TR Cloud C4 (Kurumsal)',
        specs: '16 GB DDR4 RAM • 8 vCPU • 200 GB NVMe • 10 Gbps Port',
        estPrice: '₺799 / ay',
        purchaseUrl: 'https://www.oweb.net.tr/aff.php?aff=975',
      },
    ],
  },
  hostingComTr: {
    id: 'hosting-com-tr',
    name: 'Hosting.com.tr',
    fullName: 'Hosting.com.tr / Web Hosting Bilişim Teknolojileri A.Ş.',
    url: 'https://www.hosting.com.tr/aff.php?aff=1702',
    affiliateUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
    role: 'Doğrulanan Altyapı Partneri (Yüksek Hızlı NVMe VDS)',
    roleEn: 'Verified Infrastructure Partner (High-Speed NVMe VDS)',
    badge: 'Doğrulanan Altyapı Partneri',
    accentColor: '#8B5CF6',
    enabled: true,
    recommendedTiers: [
      {
        minRamGB: 2,
        planName: 'Hosting.com.tr VPS 1',
        specs: '2 GB RAM • 2 Core CPU • 30 GB NVMe SSD',
        estPrice: '₺169 / ay',
        purchaseUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
      },
      {
        minRamGB: 4,
        planName: 'Hosting.com.tr VPS 2',
        specs: '4 GB RAM • 4 Core CPU • 60 GB NVMe SSD',
        estPrice: '₺299 / ay',
        purchaseUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
      },
      {
        minRamGB: 8,
        planName: 'Hosting.com.tr VPS 3',
        specs: '8 GB RAM • 6 Core CPU • 100 GB NVMe SSD',
        estPrice: '₺549 / ay',
        purchaseUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
      },
      {
        minRamGB: 16,
        planName: 'Hosting.com.tr VDS Ultra 4',
        specs: '16 GB RAM • 8 Core CPU • 160 GB NVMe SSD',
        estPrice: '₺899 / ay',
        purchaseUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
      },
    ],
  },
};

/**
 * Calculates the best recommended Hosting.com.tr VDS tier for the given active nodes
 */
export function getRecommendedVdsPlan(estimatedRamMB: number) {
  const ramGB = estimatedRamMB / 1024;
  const tiers = SPONSORS.hostingComTr?.recommendedTiers;
  if (!tiers || tiers.length === 0) return null;

  if (ramGB <= 2.2) {
    return tiers[0];
  } else if (ramGB <= 4.2) {
    return tiers[1];
  } else if (ramGB <= 8.5) {
    return tiers[2];
  } else {
    return tiers[3] || tiers[2];
  }
}

/**
 * Calculates the best recommended OWEB TR Cloud tier for the given active nodes
 */
export function getRecommendedOwebPlan(estimatedRamMB: number) {
  const ramGB = estimatedRamMB / 1024;
  const tiers = SPONSORS.odeaweb?.recommendedTiers;
  if (!tiers || tiers.length === 0) return null;

  if (ramGB <= 2.2) {
    return tiers[0];
  } else if (ramGB <= 4.2) {
    return tiers[1];
  } else if (ramGB <= 8.5) {
    return tiers[2];
  } else {
    return tiers[3] || tiers[2];
  }
}

// ─── Template to Sponsor / Affiliate Mapping ──────────────────

export interface TemplateSponsorInfo {
  sponsorId: 'odeaweb' | 'hostingComTr';
  sponsorName: string;
  badgeLabelTr: string;
  badgeLabelEn: string;
  noteTr: string;
  noteEn: string;
  ctaTextTr: string;
  ctaTextEn: string;
  affiliateUrl: string;
}

/**
 * Single source of truth for template-to-sponsor associations.
 * Any template mapped here will show the sponsor badge, affiliate disclaimer,
 * and direct sponsor action button with rel="sponsored noopener".
 */
export const TEMPLATE_SPONSORS: Record<string, TemplateSponsorInfo> = {
  // 1. Web Siteleri & CMS
  'strapi-headless-cms': {
    sponsorId: 'hostingComTr',
    sponsorName: 'Hosting.com.tr',
    badgeLabelTr: 'Hosting.com.tr Önerisi',
    badgeLabelEn: 'Recommended by Hosting.com.tr',
    noteTr: 'İş ortaklığı / Sponsorlu',
    noteEn: 'Affiliate Partnership / Sponsored',
    ctaTextTr: 'Uyumlu VDS Kirala',
    ctaTextEn: 'Get Compatible VDS',
    affiliateUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
  },
  // 2. 4K Medya, Sinema & Dizi
  'ultimate-4k-media-suite': {
    sponsorId: 'odeaweb',
    sponsorName: 'OWEB',
    badgeLabelTr: 'OWEB TR Cloud 10 Gbps Önerisi',
    badgeLabelEn: 'OWEB TR Cloud 10 Gbps Pick',
    noteTr: 'İş ortaklığı / Sponsorlu',
    noteEn: 'Affiliate Partnership / Sponsored',
    ctaTextTr: 'OWEB TR Cloud Seç',
    ctaTextEn: 'Select OWEB TR Cloud',
    affiliateUrl: 'https://www.oweb.net.tr/aff.php?aff=975',
  },
  'immich-ai-photo-vault': {
    sponsorId: 'odeaweb',
    sponsorName: 'OWEB',
    badgeLabelTr: 'OWEB TR Cloud NVMe Önerisi',
    badgeLabelEn: 'OWEB TR Cloud NVMe Pick',
    noteTr: 'İş ortaklığı / Sponsorlu',
    noteEn: 'Affiliate Partnership / Sponsored',
    ctaTextTr: 'OWEB TR Cloud Seç',
    ctaTextEn: 'Select OWEB TR Cloud',
    affiliateUrl: 'https://www.oweb.net.tr/aff.php?aff=975',
  },
  // 3. Oyun Sunucuları
  'palworld-dedicated-stack': {
    sponsorId: 'odeaweb',
    sponsorName: 'OWEB',
    badgeLabelTr: 'OWEB TR Cloud Yüksek RAM',
    badgeLabelEn: 'OWEB TR Cloud High RAM',
    noteTr: 'İş ortaklığı / Sponsorlu',
    noteEn: 'Affiliate Partnership / Sponsored',
    ctaTextTr: 'OWEB TR Cloud Kirala',
    ctaTextEn: 'Rent OWEB TR Cloud',
    affiliateUrl: 'https://www.oweb.net.tr/aff.php?aff=975',
  },
  'cs2-arena-stack': {
    sponsorId: 'hostingComTr',
    sponsorName: 'Hosting.com.tr',
    badgeLabelTr: 'Hosting.com.tr Düşük Ping',
    badgeLabelEn: 'Hosting.com.tr Low Ping',
    noteTr: 'İş ortaklığı / Sponsorlu',
    noteEn: 'Affiliate Partnership / Sponsored',
    ctaTextTr: 'Oyun VDS Kirala',
    ctaTextEn: 'Rent Game VDS',
    affiliateUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
  },
  // 4. E-Ticaret & SaaS
  'baserow-nocode-suite': {
    sponsorId: 'hostingComTr',
    sponsorName: 'Hosting.com.tr',
    badgeLabelTr: 'Hosting.com.tr Önerisi',
    badgeLabelEn: 'Recommended by Hosting.com.tr',
    noteTr: 'İş ortaklığı / Sponsorlu',
    noteEn: 'Affiliate Partnership / Sponsored',
    ctaTextTr: 'VDS İncele',
    ctaTextEn: 'Explore VDS',
    affiliateUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
  },
  // 5. Kurumsal & Ofis
  'nextcloud-collabora-office': {
    sponsorId: 'hostingComTr',
    sponsorName: 'Hosting.com.tr',
    badgeLabelTr: 'Hosting.com.tr Kurumsal',
    badgeLabelEn: 'Hosting.com.tr Enterprise',
    noteTr: 'İş ortaklığı / Sponsorlu',
    noteEn: 'Affiliate Partnership / Sponsored',
    ctaTextTr: 'Kurumsal VDS Kirala',
    ctaTextEn: 'Rent Enterprise VDS',
    affiliateUrl: 'https://www.hosting.com.tr/aff.php?aff=1702',
  },
};

export function getTemplateSponsor(templateId: string): TemplateSponsorInfo | null {
  if (isCommercialAdsDisabled()) return null;
  return TEMPLATE_SPONSORS[templateId] || null;
}
