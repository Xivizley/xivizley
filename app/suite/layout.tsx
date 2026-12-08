import type { Metadata } from 'next';
import { PLATFORM_STATS } from '@/lib/constants/stats';
import { buildAlternates } from '@/lib/metadata';

export const metadata: Metadata = {
  title: 'XIVIZLEY Suite — Tek Komutla Self-Hosted Bulut Paketi',
  description:
    'Nextcloud tabanlı bulut, parola kasası ve dosya senkronizasyonu modüllerini kendi sunucunuza tek komutla kurun. Kendi diskiniz, kendi PostgreSQL veritabanınız, otomatik Let’s Encrypt SSL.',
  openGraph: {
    title: `XIVIZLEY Suite ${PLATFORM_STATS.suiteLabel} — Self-Hosted Bulut Paketi`,
    description:
      'Kendi sunucunuzda barındırılan bulut, kasa ve dosya senkronizasyonu modülleri; tek komutla kurulum.',
    url: 'https://xivizley.com.tr/suite',
    siteName: 'XIVIZLEY',
    type: 'website',
  },
  twitter: {
    title: 'XIVIZLEY Suite — Self-Hosted Bulut Paketi',
    description: 'Kendi sunucunuzda barındırılan bulut, kasa ve dosya senkronizasyonu modülleri.',
  },
  alternates: buildAlternates('/suite'),
};

export default function SuiteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
