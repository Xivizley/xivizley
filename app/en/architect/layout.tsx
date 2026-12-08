// ============================================================
// XIVIZLEY — English Architect Layout (SEO & Hreflang)
// app/en/architect/layout.tsx
// ============================================================

import type { Metadata } from 'next';
import { buildAlternates } from '@/lib/metadata';
import { PLATFORM_STATS } from '@/lib/constants/stats';

const TITLE = 'XIVIZLEY Architech — Visual Docker Compose Canvas';
const DESCRIPTION = `Drag-and-drop ${PLATFORM_STATS.totalModules}+ Docker services, catch port conflicts before deploy, generate a DIN EN 61082-1 blueprint and a 1-click SSH deploy script. Free, MIT, no signup.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: buildAlternates('/architect'),
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: 'https://xivizley.com.tr/en/architect',
    siteName: 'XIVIZLEY',
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: 'https://xivizley.com.tr/api/og?lang=en',
        width: 1200,
        height: 630,
        alt: 'XIVIZLEY Architech — visual Docker compose canvas',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['https://xivizley.com.tr/api/og?lang=en'],
  },
};

export default function EnArchitectLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
