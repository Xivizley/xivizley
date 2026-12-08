import { Metadata } from 'next';
import { PLATFORM_STATS } from '@/lib/constants/stats';
import { buildAlternates } from '@/lib/metadata';

const DESCRIPTION = `XIVIZLEY Architech ile ${PLATFORM_STATS.totalModules} Docker servisini görsel tuvalde bağlayın, canlı port çakışması tespit edin, DIN EN 61082-1 paftası üretin ve tek tıkla VDS sunucunuza kurun.`;

export const metadata: Metadata = {
  title: 'XIVIZLEY Architech — Görsel Docker Mimarlık Tuvali',
  description: DESCRIPTION,
  openGraph: {
    title: 'XIVIZLEY Architech — Görsel Docker Mimarlık Tuvali | XIVIZLEY',
    description: DESCRIPTION,
    url: 'https://xivizley.com.tr/architect',
    siteName: 'XIVIZLEY',
    type: 'website',
  },
  twitter: {
    title: 'XIVIZLEY Architech — Görsel Docker Mimarlık Tuvali | XIVIZLEY',
    description: DESCRIPTION,
  },
  alternates: buildAlternates('/architect'),
};

export default function ArchitectLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
