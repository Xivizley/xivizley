// ============================================================
// XIVIZLEY — Pricing / "Free vs Hosted" Page (shared view)
// components/pricing/PricingView.tsx
//
// Neden bu sayfa var: ziyaretçiler "bu ücretli mi, sunucu ne kadar
// tutar, nerede para ödeyeceğim" sorularının cevabını bir sayfada
// bulamıyordu. Burada tek yerde: yazılım maliyeti, sunucu maliyeti,
// iş ortağı şeffaflığı ve itiraz cevapları (FAQ).
//
// Kural: burada OLMAYAN bir ücret/plan anlatılmaz. Ödeme altyapısı
// yok; "premium" ifadesi yalnızca gelecekteki barındırılan
// senkronizasyon için ve "şu an satışta değil" kaydıyla geçer.
// ============================================================

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ShieldCheck,
  Server,
  Boxes,
  Code2,
  CircleDollarSign,
  LockKeyhole,
  Terminal,
  Download,
  HelpCircle,
  Info,
} from 'lucide-react';

import { PLATFORM_STATS } from '@/lib/constants/stats';
import { PARTNERS, affiliateLink } from '@/lib/affiliate';

export type PricingLang = 'tr' | 'en';

interface PricingViewProps {
  lang: PricingLang;
}

/**
 * FAQ tek kaynak: hem ekranda hem FAQPage JSON-LD'de aynı metin
 * kullanılsın diye burada tanımlı (SEO ile ekranın ayrışması
 * gerçekten oluyor, o yüzden tek dizi).
 */
const FAQ: Record<PricingLang, { q: string; a: string }[]> = {
  tr: [
    {
      q: 'XIVIZLEY gerçekten ücretsiz mi?',
      a: `Evet. Tuval, port çakışması radarı, ${PLATFORM_STATS.totalModules} modül, ${PLATFORM_STATS.totalTemplates} hazır stack ve dışa aktarımların tamamı ücretsiz. Kayıt zorunlu değil, kredi kartı istenmiyor, kullanım sayısı sınırı yok. Kaynak kod MIT lisanslı.`,
    },
    {
      q: 'Peki nerede para ödüyorum?',
      a: 'Yazılım için hiçbir yerde. Tek gerçek maliyet, ürettiğiniz mimariyi çalıştıracağınız sunucu (VDS). Onu da istediğiniz sağlayıcıdan alabilirsiniz — XIVIZLEY sunucu satmıyor, sağlayıcıya bağlı değil.',
    },
    {
      q: 'Compose dosyam sunucularınıza gidiyor mu?',
      a: 'Hayır. YAML ayrıştırma, diyagram çizimi, port çakışması çözümü ve script üretimi tarayıcıda çalışır. Siz açıkça kaydetmedikçe dosya cihazınızdan çıkmaz.',
    },
    {
      q: 'Ne kadar sunucu gerekiyor?',
      a: 'Docker + Compose kurulu bir Linux VDS yeterli. Başlangıç için 1 vCPU / 1 GB RAM birkaç servisi kaldırır; Immich, Supabase gibi ağır stack’lerde 2–4 GB RAM önerilir. Gereken kaynak, seçtiğiniz modüllere göre tuvalde hesaplanır.',
    },
    {
      q: 'Coolify veya Portainer kullanıyorum, geçmek zorunda mıyım?',
      a: 'Hayır. XIVIZLEY dağıtım öncesi araçtır: mevcut compose dosyanızı içe aktarıp çakışmaları görür, düzelttikten sonra aynı YAML’ı dışa aktarır. Coolify/Portainer çalışmaya devam eder; yan yana kullanılır.',
    },
    {
      q: 'İleride ücretli plan gelir mi?',
      a: 'Şu an ücretli plan yok ve ödeme altyapısı bulunmuyor. Ücretli bir katman eklenirse yalnızca barındırılan bulut senkronizasyonu kapsar; MIT lisanslı self-host kodu ücretli hâle getirilmez. Böyle bir değişiklik önce bu sayfada duyurulur.',
    },
    {
      q: 'Sunucu linklerinden komisyon mu alıyorsunuz?',
      a: 'Evet ve bunu saklamıyoruz. Aşağıdaki sağlayıcı linkleri iş ortağı (affiliate) linkidir: oradan sunucu alırsanız XIVIZLEY komisyon alır, sizin ödediğiniz fiyat değişmez. Site bu gelirle ayakta kalıyor; yazılım her zaman ücretsiz.',
    },
  ],
  en: [
    {
      q: 'Is XIVIZLEY actually free?',
      a: `Yes. The canvas, the port collision radar, all ${PLATFORM_STATS.totalModules} modules, ${PLATFORM_STATS.totalTemplates} ready stacks and every export are free. No signup required, no credit card, no usage cap. The source is MIT-licensed.`,
    },
    {
      q: 'So where do I pay?',
      a: 'Nowhere for the software. The only real cost is the server (VDS) that runs the stack you design. Buy it from any provider you like — XIVIZLEY does not sell servers and is not tied to one vendor.',
    },
    {
      q: 'Does my compose file leave my browser?',
      a: 'No. YAML parsing, diagram rendering, port conflict resolution and script generation run client-side. Nothing leaves your device unless you explicitly save it.',
    },
    {
      q: 'How much server do I need?',
      a: 'Any Linux VDS with Docker and Compose installed. 1 vCPU / 1 GB RAM handles a few services; heavier stacks such as Immich or Supabase want 2–4 GB RAM. The canvas estimates the requirement from the modules you pick.',
    },
    {
      q: 'I already use Coolify or Portainer — do I have to switch?',
      a: 'No. XIVIZLEY is a pre-deploy tool: import your existing compose file, see the collisions, fix them, export the same YAML. Coolify and Portainer keep running; they sit side by side.',
    },
    {
      q: 'Will there be a paid plan later?',
      a: 'There is no paid plan today and no payment infrastructure. If a paid tier is ever added it will cover hosted cloud sync only; the MIT self-hosted code will not be paywalled. Any such change is announced on this page first.',
    },
    {
      q: 'Do you earn commission from the server links?',
      a: 'Yes, and we say so plainly. The provider links below are affiliate links: if you buy a server through them XIVIZLEY earns a commission and your price stays the same. That revenue keeps the site running; the software stays free.',
    },
  ],
};

export function PricingView({ lang }: PricingViewProps) {
  const isTr = lang === 'tr';
  const faq = FAQ[lang];

  const copy = {
    badge: isTr ? 'Fiyatlandırma — sürpriz yok' : 'Pricing — no surprises',
    titleA: isTr ? 'Yazılım ücretsiz.' : 'The software is free.',
    titleB: isTr ? 'Parayı sunucuya veriyorsun.' : 'The server is the only cost.',
    subtitle: isTr
      ? `Kayıt yok, kredi kartı yok, kullanım sınırı yok. ${PLATFORM_STATS.totalModules} modül ve ${PLATFORM_STATS.totalTemplates} hazır stack dahil her şey MIT lisanslı.`
      : `No signup, no credit card, no usage cap. All ${PLATFORM_STATS.totalModules} modules and ${PLATFORM_STATS.totalTemplates} ready stacks, MIT-licensed.`,
    ctaCanvas: isTr ? 'Tuvali aç' : 'Open the canvas',
    ctaCode: isTr ? 'Kaynak kodu gör' : 'View source',
    plansTitle: isTr ? 'Üç plan, tek fiyat: ₺0' : 'Three plans, one price: ₺0',
    plansSub: isTr
      ? 'Aynı ürünün üç kullanım biçimi. Hiçbiri diğerinin özelliğini kilitlemez.'
      : 'Three ways to use the same product. None of them locks features behind the others.',
    costTitle: isTr ? 'Gerçek aylık maliyet' : 'The real monthly cost',
    costSub: isTr
      ? 'Bir stack’i yayına almanın toplam maliyeti. Sunucu fiyatı sağlayıcıya göre değişir, gerisi sabit.'
      : 'Total cost to put a stack live. The server price varies by provider; everything else is fixed.',
    faqTitle: isTr ? 'Sık sorulan sorular' : 'Frequently asked questions',
    faqSub: isTr
      ? 'Fiyat, gizlilik ve geçiş hakkında en çok sorulan yedi soru.'
      : 'The seven questions we get most about price, privacy and migration.',
    disclosureTitle: isTr ? 'Şeffaflık notu' : 'Transparency note',
    disclosure: isTr
      ? 'Bu sayfadaki sunucu linkleri iş ortağı linkidir. Oradan alım yaparsanız XIVIZLEY komisyon alır; sizin ödediğiniz fiyat değişmez, sıralama komisyona göre belirlenmez.'
      : 'The server links on this page are affiliate links. If you buy through them XIVIZLEY earns a commission; your price does not change and the order is not influenced by commission.',
  };

  const plans = [
    {
      name: isTr ? 'Barındırılan tuval' : 'Hosted canvas',
      price: '₺0',
      cadence: isTr ? 'süresiz' : 'forever',
      icon: Boxes,
      accent: 'text-violet-300 border-violet-500/40 bg-violet-500/10',
      desc: isTr
        ? 'Tarayıcıda tasarla, hiçbir şey kurmadan.'
        : 'Design in the browser without installing anything.',
      points: isTr
        ? [
            'Kayıt gerekmez, hemen kullanılır',
            `${PLATFORM_STATS.totalModules} modül, ${PLATFORM_STATS.totalTemplates} hazır stack`,
            'Mermaid, DOT, compose, .env ve kurulum scripti dışa aktarımı',
            'Port çakışması radarı ve başlatma sırası',
            'Projeleri cihazda tutabilir, istersen hesap açıp paylaşabilirsin',
          ]
        : [
            'No signup, usable immediately',
            `${PLATFORM_STATS.totalModules} modules, ${PLATFORM_STATS.totalTemplates} ready stacks`,
            'Export Mermaid, DOT, compose, .env and setup scripts',
            'Port collision radar and start order',
            'Keep projects on your device, or sign in to share them',
          ],
      cta: { label: isTr ? 'Tuvali aç' : 'Open canvas', href: isTr ? '/architect' : '/en/architect' },
      highlight: true,
    },
    {
      name: isTr ? 'Self-host' : 'Self-host',
      price: '₺0',
      cadence: isTr ? 'MIT, sınırsız' : 'MIT, unlimited',
      icon: Terminal,
      accent: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10',
      desc: isTr
        ? 'Kodu kendi sunucunda çalıştır, tam kontrol.'
        : 'Run the code on your own server, full control.',
      points: isTr
        ? [
            'Depo MIT lisanslı, ticari kullanım serbest',
            'Docker + Compose kurulu herhangi bir Linux sunucu',
            'Tek satır kurulum scripti',
            'Veri tamamen sende, dış servise bağımlılık yok',
            'Sürümü sen seçersin, güncelleme zorunlu değil',
          ]
        : [
            'MIT-licensed repository, commercial use allowed',
            'Any Linux server with Docker + Compose',
            'One-line install script',
            'Your data stays with you, no third-party dependency',
            'You pick the version, updates are not forced',
          ],
      cta: { label: isTr ? 'Kaynak kodu gör' : 'View source', href: 'https://github.com/Xivizley/xivizley', external: true },
      highlight: false,
    },
    {
      name: isTr ? 'Bulut senkronizasyonu' : 'Cloud sync',
      price: '₺0',
      cadence: isTr ? 'hediye · satışta değil' : 'free · not on sale',
      icon: LockKeyhole,
      accent: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
      desc: isTr
        ? 'Cihazlar arası senkronizasyon. Bugün ücretsiz, ödeme altyapısı yok.'
        : 'Sync across devices. Free today, no payment infrastructure.',
      points: isTr
        ? [
            'Aynı mimariyi birden fazla cihazda aç',
            'Şu an ücretsiz; satın alma sayfası yok',
            'İleride ücretli olursa yalnızca bu katman olur',
            'Self-host kullanımı bundan etkilenmez',
            'MIT kod hiçbir zaman ücretli hâle gelmez',
          ]
        : [
            'Open the same architecture on multiple devices',
            'Free right now; there is no checkout page',
            'If it is ever paid, only this layer is affected',
            'Self-hosted use is never affected',
            'The MIT code is never paywalled',
          ],
      cta: null,
      highlight: false,
    },
  ];

  const costs = [
    {
      label: isTr ? 'XIVIZLEY lisansı' : 'XIVIZLEY license',
      value: '₺0',
      note: isTr ? 'MIT, süresiz' : 'MIT, forever',
      free: true,
    },
    {
      label: isTr ? 'VDS / sunucu' : 'VDS / server',
      value: isTr ? '₺149 – ₺169+' : '₺149 – ₺169+',
      note: isTr ? 'sağlayıcıya göre, aylık başlangıç' : 'per provider, monthly starting point',
      free: false,
    },
    {
      label: isTr ? 'Domain' : 'Domain',
      value: isTr ? 'opsiyonel' : 'optional',
      note: isTr ? 'IP ile de çalışır' : 'works on an IP too',
      free: false,
    },
    {
      label: isTr ? 'Yedekleme, şifreleme, scriptler' : 'Backups, encryption, scripts',
      value: '₺0',
      note: isTr ? 'tuvalde üretilir' : 'generated in the canvas',
      free: true,
    },
  ];

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: isTr ? 'tr-TR' : 'en-US',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#090514] text-[#F5F3FF] selection:bg-[#8B5CF6]/30 selection:text-[#F5F3FF]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-16 sm:px-6 lg:px-8">
        {/* Hero */}
        <div className="text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#2B1A42] bg-[#0E091E] px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-200">
            <CircleDollarSign className="h-3.5 w-3.5 text-[#8B5CF6]" />
            {copy.badge}
          </div>

          <h1 className="mx-auto max-w-3xl text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            <span className="block">{copy.titleA}</span>
            <span className="mt-2 block bg-gradient-to-r from-[#8B5CF6] via-[#C084FC] to-[#00F2FE] bg-clip-text text-transparent">
              {copy.titleB}
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#C9BFD8] sm:text-lg">
            {copy.subtitle}
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={isTr ? '/architect' : '/en/architect'}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#7C4DEB] sm:w-auto"
            >
              {copy.ctaCanvas}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="https://github.com/Xivizley/xivizley"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2B1A42] bg-[#0E091E] px-6 py-3 font-medium text-violet-200 transition-colors hover:border-violet-500/40 hover:bg-[#150D2E] sm:w-auto"
            >
              <Code2 className="h-4 w-4" />
              {copy.ctaCode}
            </a>
          </div>

          <p className="mt-5 inline-flex items-center gap-2 font-mono text-[11px] text-[#8B7D9E]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            {isTr
              ? 'Kredi kartı istenmez · hesap zorunlu değil · MIT lisans'
              : 'No credit card · no account required · MIT license'}
          </p>
        </div>

        {/* Plans */}
        <section id="plans" className="mt-20">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{copy.plansTitle}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-[#8B7D9E]">{copy.plansSub}</p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {plans.map((plan) => {
              const Icon = plan.icon;
              return (
                <div
                  key={plan.name}
                  className={`relative flex flex-col rounded-2xl border bg-[#0E091E] p-6 ${
                    plan.highlight ? 'border-[#8B5CF6]/60 shadow-[0_0_40px_-12px_rgba(139,92,246,0.55)]' : 'border-[#2B1A42]'
                  }`}
                >
                  {plan.highlight && (
                    <span className="absolute -top-3 left-6 rounded-full border border-[#8B5CF6]/50 bg-[#150D2E] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-violet-200">
                      {isTr ? 'En hızlı başlangıç' : 'Fastest start'}
                    </span>
                  )}

                  <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border ${plan.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>

                  <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold tracking-tight text-white">{plan.price}</span>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#8B7D9E]">
                      {plan.cadence}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#C9BFD8]">{plan.desc}</p>

                  <ul className="mt-5 space-y-2.5 text-sm">
                    {plan.points.map((point) => (
                      <li key={point} className="flex gap-2.5 text-[#C9BFD8]">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span className="leading-relaxed">{point}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-6">
                    {plan.cta ? (
                      'external' in plan.cta && plan.cta.external ? (
                        <a
                          href={plan.cta.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2B1A42] bg-[#120a22] px-4 py-2.5 text-sm font-medium text-violet-200 transition-colors hover:border-violet-500/40"
                        >
                          {plan.cta.label}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <Link
                          href={plan.cta.href}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2B1A42] bg-[#120a22] px-4 py-2.5 text-sm font-medium text-violet-200 transition-colors hover:border-violet-500/40"
                        >
                          {plan.cta.label}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#2B1A42] px-4 py-2.5 text-center font-mono text-[11px] uppercase tracking-wider text-[#8B7D9E]">
                        {isTr ? 'Satın alma sayfası yok' : 'No checkout page'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Real cost table + partner options */}
        <section id="costs" data-aff-placement="pricing" className="mt-20">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{copy.costTitle}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-[#8B7D9E]">{copy.costSub}</p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="overflow-hidden rounded-2xl border border-[#2B1A42] bg-[#0b0717]">
              {costs.map((row, i) => (
                <div
                  key={row.label}
                  className={`flex items-center justify-between gap-4 px-5 py-4 ${
                    i !== costs.length - 1 ? 'border-b border-[#2B1A42]' : ''
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium text-[#F5F3FF]">{row.label}</p>
                    <p className="font-mono text-[11px] text-[#8B7D9E]">{row.note}</p>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-sm font-bold ${
                      row.free ? 'text-emerald-400' : 'text-violet-200'
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#2B1A42] bg-[#0E091E] p-5">
              <div className="mb-3 flex items-center gap-2">
                <Server className="h-4 w-4 text-[#8B5CF6]" />
                <h3 className="text-sm font-bold text-white">
                  {isTr ? 'Sunucuyu nereden alayım?' : 'Where should I get the server?'}
                </h3>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-[#8B7D9E]">
                {isTr
                  ? 'Fark etmez — Docker kuran her sağlayıcı olur. Aşağıdakiler iş ortaklarımız; fiyatlar başlangıç seviyesidir.'
                  : 'Any provider that gives you Docker works. These are our partners; prices are entry level.'}
              </p>

              <div className="space-y-2.5">
                {(['oweb', 'hosting'] as const).map((id) => {
                  const partner = PARTNERS[id];
                  return (
                    <a
                      key={id}
                      href={affiliateLink(id, 'pricing')}
                      target="_blank"
                      rel="sponsored noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#2B1A42] bg-[#120a22] px-4 py-3 transition-colors hover:border-violet-500/40"
                    >
                      <span className="text-sm font-medium text-[#F5F3FF]">{partner.name}</span>
                      <span className="flex items-center gap-2 font-mono text-xs text-[#8B7D9E]">
                        {partner.priceFrom}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </a>
                  );
                })}
              </div>

              <div className="mt-4 flex gap-2 rounded-xl border border-[#2B1A42] bg-[#0b0717] p-3">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B7D9E]" />
                <p className="text-[11px] leading-relaxed text-[#8B7D9E]">{copy.disclosure}</p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mt-20">
          <div className="text-center">
            <div className="mb-3 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#8B7D9E]">
              <HelpCircle className="h-3.5 w-3.5" />
              FAQ
            </div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{copy.faqTitle}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-[#8B7D9E]">{copy.faqSub}</p>
          </div>

          <div className="mx-auto mt-9 max-w-3xl space-y-2.5">
            {faq.map((item) => (
              <details
                key={item.q}
                className="group rounded-xl border border-[#2B1A42] bg-[#0E091E] px-5 py-4 transition-colors open:border-violet-500/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[#F5F3FF] [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="font-mono text-lg leading-none text-[#8B5CF6] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#C9BFD8]">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mt-20 rounded-3xl border border-[#2B1A42] bg-gradient-to-br from-[#120a22] via-[#0E091E] to-[#0b0717] px-6 py-12 text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {isTr ? 'Ödeme yapmadan dene.' : 'Try it without paying anything.'}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#8B7D9E]">
            {isTr
              ? 'Tuval tarayıcıda açılır, kurulum gerekmez. Beğenmezsen hiçbir şey ödemedin.'
              : 'The canvas opens in your browser, nothing to install. If you dislike it, you paid nothing.'}
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={isTr ? '/architect' : '/en/architect'}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#7C4DEB] sm:w-auto"
            >
              {copy.ctaCanvas}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={isTr ? '/templates' : '/templates'}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2B1A42] bg-[#0E091E] px-6 py-3 font-medium text-violet-200 transition-colors hover:border-violet-500/40 sm:w-auto"
            >
              <Download className="h-4 w-4" />
              {isTr ? `${PLATFORM_STATS.totalTemplates} hazır stack` : `${PLATFORM_STATS.totalTemplates} ready stacks`}
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
