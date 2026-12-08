'use client';

// ============================================================
// XIVIZLEY — English Architect Entrypoint (/en/architect)
// Aynı tuvali İngilizce arayüzle açar; paylaşılan İngilizce
// linklerde dilin Türkçe'ye düşmesini engeller.
// ============================================================

import { useEffect } from 'react';
import ArchitectPage from '@/app/(builder)/architect/page';
import { useI18nStore } from '@/lib/i18n/store';

export default function EnglishArchitectPage() {
  const setLang = useI18nStore((s) => s.setLang);

  useEffect(() => {
    setLang('en');
  }, [setLang]);

  return <ArchitectPage />;
}
