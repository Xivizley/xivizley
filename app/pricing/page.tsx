// ============================================================
// XIVIZLEY — Pricing / Free vs Hosted (/pricing)
// app/pricing/page.tsx
// Şeffaf fiyat sayfası: yazılım ₺0, sunucu maliyeti ayrı.
// ============================================================

import React from 'react';
import type { Metadata } from 'next';
import { Navbar } from '@/components/shared/Navbar';
import { PricingView } from '@/components/pricing/PricingView';
import { buildAlternates } from '@/lib/metadata';
import { TRANSLATED_PAIRS } from '@/lib/constants/site';

const DESCRIPTION = `XIVIZLEY tamamen ücretsiz ve MIT lisanslıdır: kayıt yok, kredi kartı yok, kullanım sınırı yok. Tek gerçek maliyet, stack'i çalıştıracağınız VDS'tir — sunucu fiyatları ve tüm ücret sorularının cevabı.`;

export const metadata: Metadata = {
  title: 'Fiyatlandırma — XIVIZLEY ücretsiz, sunucu maliyeti şeffaf',
  description: DESCRIPTION,
  keywords: [
    'xivizley fiyat',
    'xivizley ücretsiz mi',
    'docker compose aracı fiyat',
    'self-host maliyeti',
    'vds sunucu fiyatları',
    'açık kaynak docker alternatifi',
  ],
  alternates: buildAlternates(TRANSLATED_PAIRS.pricing.tr, TRANSLATED_PAIRS.pricing),
  openGraph: {
    title: 'Fiyatlandırma — XIVIZLEY ücretsiz, sunucu maliyeti şeffaf',
    description: DESCRIPTION,
    url: 'https://xivizley.com.tr/pricing',
    siteName: 'XIVIZLEY',
    locale: 'tr_TR',
    type: 'website',
    images: [
      {
        url: 'https://xivizley.com.tr/api/og',
        width: 1200,
        height: 630,
        alt: 'XIVIZLEY fiyatlandırma — ücretsiz yazılım, şeffaf sunucu maliyeti',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Fiyatlandırma — XIVIZLEY ücretsiz',
    description: DESCRIPTION,
    creator: '@xivizley',
    images: ['https://xivizley.com.tr/api/og'],
  },
};

export default function PricingPage() {
  return (
    <>
      <Navbar />
      <PricingView lang="tr" />
    </>
  );
}
