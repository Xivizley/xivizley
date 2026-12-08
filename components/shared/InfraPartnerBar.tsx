'use client';

// ============================================================
// XIVIZLEY — Infrastructure Partner Bar
// components/shared/InfraPartnerBar.tsx
//
// Amaç: affiliate ortaklarına giden tıklamayı artırmak.
// Kompakt, sayfa başında duran, iki net CTA'lı şerit.
// ============================================================

import { affiliateLink } from '@/lib/affiliate';
import { useCurrentLang } from '@/lib/i18n/store';
import { isCommercialAdsDisabled } from '@/lib/utils/adPolicy';
import { ArrowUpRight, Server, Zap } from 'lucide-react';

interface Props {
  /** Tıklama raporunda görünecek yerleşim adı, örn. "home-top" */
  placement: string;
  className?: string;
}

export function InfraPartnerBar({ placement, className = '' }: Props) {
  const lang = useCurrentLang();
  const isTr = lang === 'tr';
  const isPt = lang === 'pt';
  if (isCommercialAdsDisabled()) return null;

  return (
    <section
      data-aff-placement={placement}
      className={`border-b border-[#2B1A42] bg-[#0E0720] ${className}`}
      aria-label={isTr ? 'Altyapı ortakları' : 'Infrastructure partners'}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#C084FC]">
            [ {isTr ? 'DOĞRULANMIŞ ALTYAPI ORTAKLARI' : 'VERIFIED INFRASTRUCTURE PARTNERS'} ]
          </p>
          <p className="mt-1 text-sm text-[#F5F3FF]">
            {isTr
              ? 'Yığınını kendi sunucunda çalıştır — NVMe VDS, 10 Gbps port, tek tıkla kurulum.'
              : isPt
                ? 'Execute sua stack no seu servidor — NVMe VDS, porta 10 Gbps, instalação em um clique.'
                : 'Run your stack on your own server — NVMe VDS, 10 Gbps port, one-click setup.'}
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <a
            href={affiliateLink('oweb', placement)}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="group flex items-center justify-between gap-3 border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2.5 font-mono text-xs font-semibold text-cyan-300 transition-colors hover:border-cyan-400 hover:bg-cyan-500/20"
          >
            <span className="flex items-center gap-2">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              OWEB TR Cloud
            </span>
            <span className="flex items-center gap-1 text-[10px] text-cyan-200/80">
              ₺149/ay
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </a>

          <a
            href={affiliateLink('hosting', placement)}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="group flex items-center justify-between gap-3 border border-[#8B5CF6]/50 bg-[#8B5CF6]/10 px-3.5 py-2.5 font-mono text-xs font-semibold text-[#C084FC] transition-colors hover:border-[#8B5CF6] hover:bg-[#8B5CF6]/20"
          >
            <span className="flex items-center gap-2">
              <Server className="h-3.5 w-3.5" aria-hidden="true" />
              Hosting.com.tr
            </span>
            <span className="flex items-center gap-1 text-[10px] text-[#C084FC]/80">
              ₺169/ay
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
