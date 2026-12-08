'use client';

// ============================================================
// XIVIZLEY — Mobile Canvas Bottom Navigation Bar
// components/canvas/MobileBottomBar.tsx
// Glassmorphic Obsidian Violet HUD for Touch Devices (md:hidden)
// ============================================================

import React from 'react';
import { PLATFORM_STATS } from '@/lib/constants/stats';
import {
  Package,
  Sliders,
  Cloud,
  Rocket,
  Maximize2,
  AlertTriangle,
} from 'lucide-react';
import { useI18nStore } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

export interface MobileBottomBarProps {
  nodeCount: number;
  conflictCount: number;
  isInspectorOpen: boolean;
  onOpenModules: () => void;
  onToggleInspector: () => void;
  onOpenDeploy: (tab?: 'suite' | 'quick' | 'manual') => void;
  onFitView?: () => void;
}

export function MobileBottomBar({
  nodeCount,
  conflictCount,
  isInspectorOpen,
  onOpenModules,
  onToggleInspector,
  onOpenDeploy,
  onFitView,
}: MobileBottomBarProps) {
  const { lang } = useI18nStore();
  const isTr = lang === 'tr';
  const isPt = lang === 'pt';

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[#0D0719]/95 backdrop-blur-xl border-t border-[#2B1A42] px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-2xl transition-all"
      aria-label="Mobil Tuval Menüsü"
    >
      <div className="flex items-center justify-between gap-1 max-w-lg mx-auto">
        {/* 1. Canvas / Focus Button */}
        <button
          type="button"
          onClick={onFitView}
          className="flex flex-1 flex-col items-center justify-center py-1 px-1 rounded-[2px] text-[#8B7D9E] hover:text-[#C084FC] hover:bg-[#1E1235]/60 active:scale-95 transition-all"
          title={isTr ? 'Tuvali Odakla' : isPt ? 'Ajustar Tela' : 'Fit Canvas'}
        >
          <Maximize2 className="h-4 w-4" />
          <span className="text-[10px] font-mono mt-0.5 leading-none">
            {isTr ? 'Odakla' : isPt ? 'Ajustar' : 'Fit'}
          </span>
        </button>

        {/* 2. Modules Catalog Trigger */}
        <button
          type="button"
          onClick={onOpenModules}
          className="relative flex flex-1 flex-col items-center justify-center py-1 px-1 rounded-[2px] text-[#A19BAF] hover:text-[#F5F3FF] hover:bg-[#1E1235]/60 active:scale-95 transition-all"
          title={isTr ? `${PLATFORM_STATS.totalModules} Modül Kütüphanesi` : `${PLATFORM_STATS.totalModules} Module Catalog`}
        >
          <div className="relative">
            <Package className="h-4 w-4 text-[#C084FC]" />
            <span className="absolute -top-1 -right-3 rounded-[2px] bg-[#8B5CF6] px-1 py-0.2 text-[8px] font-mono font-bold text-white shadow-sm leading-tight">
              {PLATFORM_STATS.totalModules}
            </span>
          </div>
          <span className="text-[10px] font-mono mt-0.5 leading-none">
            {isTr ? 'Modüller' : isPt ? 'Módulos' : 'Modules'}
          </span>
        </button>

        {/* 3. Suite Sync Trigger */}
        <button
          type="button"
          onClick={() => onOpenDeploy('suite')}
          className="relative flex flex-1 flex-col items-center justify-center py-1 px-1 rounded-[2px] text-[#C084FC] hover:text-white hover:bg-[#1E1235]/60 active:scale-95 transition-all"
          title={isTr ? 'XIVIZLEY Space (Suite) Senkronizasyonu' : 'XIVIZLEY Space Sync'}
        >
          <div className="relative">
            <Cloud className="h-4 w-4 text-[#8B5CF6]" />
            <span className="absolute -top-1 -right-2.5 rounded-[1px] bg-[#1E1235] border border-[#8B5CF6]/60 px-1 py-0.2 text-[7px] font-mono font-bold text-[#C084FC] leading-tight">
              SYNC
            </span>
          </div>
          <span className="text-[10px] font-mono mt-0.5 leading-none font-semibold">
            Suite
          </span>
        </button>

        {/* 4. Inspector / Settings Toggle */}
        <button
          type="button"
          onClick={onToggleInspector}
          className={cn(
            'relative flex flex-1 flex-col items-center justify-center py-1 px-1 rounded-[2px] transition-all active:scale-95',
            isInspectorOpen
              ? 'text-[#C084FC] bg-[#1E1235] border border-[#8B5CF6]/50'
              : 'text-[#8B7D9E] hover:text-[#F5F3FF] hover:bg-[#1E1235]/60',
          )}
          title={isTr ? 'Yapılandırma & Kod Paneli' : 'Inspector & Code'}
        >
          <div className="relative">
            {conflictCount > 0 ? (
              <AlertTriangle className="h-4 w-4 text-rose-400 animate-pulse" />
            ) : (
              <Sliders className="h-4 w-4" />
            )}
            {nodeCount > 0 && (
              <span
                className={cn(
                  'absolute -top-1 -right-2.5 rounded-full px-1 py-0.2 text-[8px] font-mono font-bold leading-tight',
                  conflictCount > 0
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'bg-[#2B1A42] text-[#C084FC]',
                )}
              >
                {conflictCount > 0 ? conflictCount : nodeCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-mono mt-0.5 leading-none">
            {conflictCount > 0 ? (isTr ? 'Çakışma' : 'Conflict') : isTr ? 'Yapılandır' : 'Config'}
          </span>
        </button>

        {/* 5. Deploy Button */}
        <button
          type="button"
          onClick={() => onOpenDeploy('quick')}
          disabled={nodeCount === 0}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 py-1.5 px-2 rounded-[2px] text-xs font-mono font-bold text-white shadow-lg transition-all active:scale-95',
            nodeCount === 0
              ? 'bg-[#1E1235] text-[#5E4E77] border border-[#2B1A42] cursor-not-allowed opacity-60'
              : 'bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] hover:from-[#7C3AED] hover:to-[#6D28D9] shadow-[#8B5CF6]/20 border border-[#8B5CF6]/50',
          )}
          title={isTr ? 'Sunucuya Dağıt (Deploy)' : 'Deploy to Server'}
        >
          <Rocket className="h-3.5 w-3.5 shrink-0" />
          <span className="text-[11px] font-mono tracking-tight">
            {isTr ? 'Dağıt' : isPt ? 'Deploy' : 'Deploy'}
          </span>
        </button>
      </div>
    </nav>
  );
}
