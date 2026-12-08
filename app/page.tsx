// ============================================================
// XIVIZLEY — Landing Page Entrypoint
// app/page.tsx
// ============================================================

import type { Metadata } from 'next';
import LandingView from '@/components/landing/LandingView';
import { buildAlternates } from '@/lib/metadata';
import { TRANSLATED_PAIRS } from '@/lib/constants/site';

/**
 * The landing page keeps its own canonical/hreflang pair. It used to come from
 * the root layout, which also leaked the homepage canonical into every route
 * that did not override it.
 */
export const metadata: Metadata = {
  alternates: buildAlternates(TRANSLATED_PAIRS.home.tr, TRANSLATED_PAIRS.home),
};

export default function Page() {
  return <LandingView />;
}

