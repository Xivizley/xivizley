import type { Metadata } from 'next';
import { buildAlternates } from '@/lib/metadata';

export const metadata: Metadata = {
  title: 'Destek & İletişim — XIVIZLEY Homelab & VDS',
  description: 'XIVIZLEY teknik destek, 7/24 bilet oluşturma, kurulum yardımı ve doğrudan kurucu iletişim merkezi.',
  openGraph: {
    title: 'Destek & İletişim — XIVIZLEY',
    description: 'XIVIZLEY teknik destek ve yardım masası.',
    images: ['/og.png'],
  },
  alternates: buildAlternates('/destek'),
};

export default function DestekLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
