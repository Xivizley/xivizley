'use client';

// ============================================================
// XIVIZLEY — Traffic Tracker
// components/shared/TrafficTracker.tsx
//
// Her rota değişiminde tek bir sayfa görüntülemesi bildirir.
// /api ile başlayan yollar ve botlar sunucuda elenir.
// ============================================================

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export function TrafficTracker() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    last.current = pathname;

    const payload = JSON.stringify({ path: pathname });

    const send = () => {
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/api/track/view', new Blob([payload], { type: 'application/json' }));
        } else {
          void fetch('/api/track/view', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true,
          });
        }
      } catch {
        // ölçüm hatası kullanıcıyı etkilemez
      }
    };

    // Sayfa yüklenmesi bitince gönder (LCP'yi bloklamaz)
    if (document.readyState === 'complete') {
      send();
      return;
    }
    window.addEventListener('load', send, { once: true });
    return () => window.removeEventListener('load', send);
  }, [pathname]);

  return null;
}
