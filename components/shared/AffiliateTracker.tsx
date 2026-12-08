'use client';

// ============================================================
// XIVIZLEY — Affiliate Click Tracker
// components/shared/AffiliateTracker.tsx
//
// - Sayfadaki tüm affiliate (aff.php) linklerine UTM ekler.
// - Tıklamayı /api/aff/click adresine beacon ile bildirir.
// - Yerleşim: en yakın [data-aff-placement] öğesi → yoksa bölüm id'si.
// Tek yerde durur; sayfa/panelleri tek tek değiştirmek gerekmez.
// ============================================================

import { useEffect } from 'react';
import { partnerOfUrl, withAttribution } from '@/lib/affiliate';

const AFF_SELECTOR = 'a[href*="aff.php"]';

function placementFor(el: Element | null): string {
  const holder = el?.closest('[data-aff-placement]');
  const explicit = holder?.getAttribute('data-aff-placement');
  if (explicit) return explicit;
  const section = el?.closest('section');
  return section?.id || section?.getAttribute('aria-labelledby') || 'site';
}

function decorate(scope: ParentNode = document) {
  scope.querySelectorAll<HTMLAnchorElement>(AFF_SELECTOR).forEach((a) => {
    const raw = a.getAttribute('href');
    if (!raw) return;
    const partner = partnerOfUrl(raw);
    if (!partner) return;
    const tagged = withAttribution(raw, placementFor(a));
    if (tagged !== a.href) a.setAttribute('href', tagged);
    a.setAttribute('rel', 'sponsored noopener noreferrer');
  });
}

export function AffiliateTracker() {
  useEffect(() => {
    // 1) Mevcut linkleri etiketle
    decorate();

    // 2) Geç gelen (modal, sekme, liste) linkleri de yakala
    const mo = new MutationObserver(() => decorate());
    mo.observe(document.body, { childList: true, subtree: true });

    // 3) Tıklamayı kaydet
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const anchor = target?.closest?.('a[href*="aff.php"]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const partner = partnerOfUrl(anchor.getAttribute('href') || '');
      if (!partner) return;

      const payload = JSON.stringify({
        partner,
        placement: placementFor(anchor).slice(0, 64),
        page: window.location.pathname.slice(0, 128),
      });

      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/api/aff/click', new Blob([payload], { type: 'application/json' }));
        } else {
          void fetch('/api/aff/click', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true,
          });
        }
      } catch {
        // izleme başarısız olsa da kullanıcı akışı bozulmaz
      }
    };

    document.addEventListener('click', onClick, { capture: true, passive: true });

    return () => {
      mo.disconnect();
      document.removeEventListener('click', onClick, { capture: true } as EventListenerOptions);
    };
  }, []);

  return null;
}
