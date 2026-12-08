// ============================================================
// XIVIZLEY — Pricing / Free vs Hosted (/en/pricing)
// app/en/pricing/page.tsx
// ============================================================

import React from 'react';
import type { Metadata } from 'next';
import { Navbar } from '@/components/shared/Navbar';
import { PricingView } from '@/components/pricing/PricingView';
import { buildAlternates } from '@/lib/metadata';
import { TRANSLATED_PAIRS } from '@/lib/constants/site';

const DESCRIPTION = `XIVIZLEY is completely free and MIT-licensed: no signup, no credit card, no usage cap. The only real cost is the VDS that runs your stack — every pricing question answered on one page.`;

export const metadata: Metadata = {
  title: 'Pricing — XIVIZLEY is free, the server is the only cost',
  description: DESCRIPTION,
  keywords: [
    'xivizley pricing',
    'is xivizley free',
    'free docker compose builder',
    'self-host cost',
    'vds server pricing',
    'open source docker alternative pricing',
  ],
  alternates: buildAlternates(TRANSLATED_PAIRS.pricing.en, TRANSLATED_PAIRS.pricing),
  openGraph: {
    title: 'Pricing — XIVIZLEY is free',
    description: DESCRIPTION,
    url: 'https://xivizley.com.tr/en/pricing',
    siteName: 'XIVIZLEY',
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: 'https://xivizley.com.tr/api/og?lang=en',
        width: 1200,
        height: 630,
        alt: 'XIVIZLEY pricing — free software, transparent server cost',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pricing — XIVIZLEY is free',
    description: DESCRIPTION,
    creator: '@xivizley',
    images: ['https://xivizley.com.tr/api/og?lang=en'],
  },
};

export default function EnglishPricingPage() {
  return (
    <>
      <Navbar />
      <PricingView lang="en" />
    </>
  );
}
