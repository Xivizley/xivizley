'use client';

// ============================================================
// XIVIZLEY — Mobile Module Drawer (Touch-Optimized 150-Module Catalog)
// components/canvas/MobileModuleDrawer.tsx
// ============================================================

import React, { useState, useMemo } from 'react';
import { PLATFORM_STATS } from '@/lib/constants/stats';
import {
  X,
  Search,
  Package,
  Sparkles,
  LayoutTemplate,
  Plus,
  Check,
  Zap,
} from 'lucide-react';
import { MODULE_CATALOG, getAllCategories, getCategoryLabel, type ModuleDefinition } from '@/lib/data/modules';
import { STACK_TEMPLATES } from '@/lib/data/templates';
import { useArchitectStore } from '@/store/useArchitectStore';
import { useI18nStore } from '@/lib/i18n/store';
import { cn } from '@/lib/utils';

interface MobileModuleDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

export function MobileModuleDrawer({ isOpen, onClose, onToast }: MobileModuleDrawerProps) {
  const { lang } = useI18nStore();
  const isTr = lang === 'tr';
  const isPt = lang === 'pt';

  const [activeTab, setActiveTab] = useState<'modules' | 'templates'>('modules');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

  const addModule = useArchitectStore((s) => s.addModule);
  const loadTemplate = useArchitectStore((s) => s.loadTemplate);
  const clearCanvas = useArchitectStore((s) => s.clearCanvas);
  const nodes = useArchitectStore((s) => s.nodes);

  const categories = useMemo(() => {
    return ['all', ...getAllCategories()];
  }, []);

  const filteredModules = useMemo(() => {
    let list = MODULE_CATALOG;
    if (selectedCategory !== 'all') {
      list = list.filter((m) => m.category === selectedCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          (m.dockerImage && m.dockerImage.toLowerCase().includes(q)),
      );
    }
    return list;
  }, [selectedCategory, searchQuery]);

  const filteredTemplates = useMemo(() => {
    if (!searchQuery.trim()) return STACK_TEMPLATES;
    const q = searchQuery.toLowerCase().trim();
    return STACK_TEMPLATES.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.subtitle && t.subtitle.toLowerCase().includes(q)) ||
        t.tags?.some((tag) => tag.toLowerCase().includes(q)),
    );
  }, [searchQuery]);

  const handleAddModule = (module: ModuleDefinition) => {
    // Offset slightly based on existing node count to avoid stacking directly on top
    const offset = (nodes.length % 6) * 30;
    addModule(module.id, { x: 120 + offset, y: 120 + offset });
    setRecentlyAddedId(module.id);
    setTimeout(() => setRecentlyAddedId(null), 1200);

    onToast?.(
      'success',
      isTr ? `${module.name} Eklendi` : isPt ? `${module.name} Adicionado` : `${module.name} Added`,
      isTr
        ? 'Modül tuval üzerine yerleştirildi.'
        : isPt
        ? 'Módulo adicionado à tela.'
        : 'Module placed on canvas.',
    );
  };

  const handleApplyTemplate = (templateId: string) => {
    if (nodes.length > 0) {
      if (
        !window.confirm(
          isTr
            ? 'Şablonu yüklediğinizde mevcut tuval temizlenecektir. Devam edilsin mi?'
            : isPt
            ? 'Carregar o modelo substituirá o canvas atual. Continuar?'
            : 'Loading this template will clear your current canvas. Continue?',
        )
      ) {
        return;
      }
    }
    clearCanvas();
    loadTemplate(templateId);
    onToast?.(
      'success',
      isTr ? 'Şablon Yüklendi!' : isPt ? 'Modelo Carregado!' : 'Template Loaded!',
      isTr
        ? 'Hazır mimari tuvale başarıyla uygulandı.'
        : isPt
        ? 'Arquitetura aplicada com sucesso.'
        : 'Architecture stack applied successfully.',
    );
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm md:hidden animate-in fade-in duration-200">
      <div
        className="relative flex h-[85vh] w-full flex-col rounded-t-2xl border-t border-[#2B1A42] bg-[#090514] text-[#F5F3FF] shadow-2xl overflow-hidden"
        style={{
          boxShadow: '0 -10px 40px rgba(139,92,246,0.15)',
        }}
      >
        {/* Top Handle / Grab Bar */}
        <div className="flex items-center justify-center pt-2.5 pb-1">
          <div className="h-1 w-12 rounded-full bg-[#3F2761]" />
        </div>

        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#2B1A42] px-4 py-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-[#C084FC]" />
            <h2 className="text-sm font-mono font-bold text-[#F5F3FF]">
              {isTr ? 'Modül & Şablon Kütüphanesi' : isPt ? 'Biblioteca de Módulos' : 'Module & Template Catalog'}
            </h2>
            <span className="rounded-[2px] border border-[#2B1A42] bg-[#120A21] px-1.5 py-0.5 text-[10px] font-mono text-[#8B7D9E]">
              {PLATFORM_STATS.totalModules}+
            </span>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-[#2B1A42] bg-[#120A21] text-[#A19BAF] hover:text-[#F5F3FF] transition-colors"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs: Modules vs Templates */}
        <div className="flex border-b border-[#2B1A42] bg-[#0D0719] px-4 py-2 gap-2">
          <button
            onClick={() => setActiveTab('modules')}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 rounded-[2px] py-1.5 text-xs font-mono font-bold transition-all',
              activeTab === 'modules'
                ? 'bg-[#8B5CF6] text-white shadow-sm'
                : 'border border-[#2B1A42] bg-[#120A21] text-[#8B7D9E] hover:text-[#F5F3FF]',
            )}
          >
            <Package className="h-3.5 w-3.5" />
            <span>{isTr ? `Modüller (${PLATFORM_STATS.totalModules})` : isPt ? `Módulos (${PLATFORM_STATS.totalModules})` : `Modules (${PLATFORM_STATS.totalModules})`}</span>
          </button>
          <button
            onClick={() => setActiveTab('templates')}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 rounded-[2px] py-1.5 text-xs font-mono font-bold transition-all',
              activeTab === 'templates'
                ? 'bg-[#8B5CF6] text-white shadow-sm'
                : 'border border-[#2B1A42] bg-[#120A21] text-[#8B7D9E] hover:text-[#F5F3FF]',
            )}
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            <span>{isTr ? 'Hazır Şablonlar' : isPt ? 'Modelos Prontos' : 'Stack Templates'}</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="border-b border-[#2B1A42] bg-[#0D0719] px-4 py-2.5">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8B7D9E]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'modules'
                  ? isTr
                    ? `${PLATFORM_STATS.totalModules} modül arasında ara (Nginx, Plex, Postgres...)`
                    : isPt
                    ? `Buscar entre ${PLATFORM_STATS.totalModules} módulos...`
                    : `Search ${PLATFORM_STATS.totalModules} modules (Nginx, Plex, Postgres...)`
                  : isTr
                  ? 'Şablon ara (AI Studio, Media Server...)'
                  : 'Search templates...'
              }
              className="w-full rounded-[2px] border border-[#2B1A42] bg-[#06030D] pl-8 pr-8 py-1.5 text-xs font-mono text-[#F5F3FF] placeholder-[#8B7D9E]/70 focus:border-[#8B5CF6] focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-[#8B7D9E] hover:text-[#F5F3FF]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category horizontal pills (Modules tab only) */}
        {activeTab === 'modules' && (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-[#2B1A42] bg-[#090514] px-4 py-2">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              const label = cat === 'all' ? (isTr ? 'Tümü' : isPt ? 'Todos' : 'All') : getCategoryLabel(cat as any);
              const count =
                cat === 'all'
                  ? PLATFORM_STATS.totalModules
                  : MODULE_CATALOG.filter((m) => m.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    'flex shrink-0 items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-[11px] font-mono transition-all',
                    isSelected
                      ? 'border border-[#8B5CF6] bg-[#1E1235] text-[#C084FC] font-bold'
                      : 'border border-[#2B1A42] bg-[#120A21] text-[#8B7D9E] hover:text-[#F5F3FF]',
                  )}
                >
                  <span>{label}</span>
                  <span className="text-[9px] opacity-70">({count})</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {activeTab === 'modules' ? (
            filteredModules.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-[#8B7D9E]">
                <Package className="h-8 w-8 mb-2 opacity-50" />
                <p className="text-xs font-mono">
                  {isTr ? 'Aramanızla eşleşen modül bulunamadı.' : 'No modules matched your query.'}
                </p>
              </div>
            ) : (
              filteredModules.map((module) => {
                const isRecentlyAdded = recentlyAddedId === module.id;
                return (
                  <div
                    key={module.id}
                    className="flex items-center justify-between gap-3 rounded-[2px] border border-[#2B1A42] bg-[#120A21] p-3 transition-colors hover:border-[#8B5CF6]/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: module.color || '#8B5CF6' }}
                        />
                        <h4 className="text-xs font-bold text-[#F5F3FF] truncate">{module.name}</h4>
                        <span className="rounded-[2px] border border-[#2B1A42] bg-[#090514] px-1.5 py-0.2 text-[9px] font-mono text-[#8B7D9E] uppercase">
                          {module.category}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-[10px] text-[#A19BAF]">
                        {module.description}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[9px] font-mono text-[#8B7D9E]">
                        <span>RAM: ~{module.resources?.ramMB || 256}MB</span>
                        {module.ports?.[0] && (
                          <span>
                            Port: {module.ports[0].default}:{module.ports[0].internal}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleAddModule(module)}
                      disabled={isRecentlyAdded}
                      className={cn(
                        'flex shrink-0 items-center gap-1 rounded-[2px] px-3 py-2 text-xs font-mono font-bold transition-all',
                        isRecentlyAdded
                          ? 'border border-emerald-500/50 bg-emerald-950/60 text-emerald-300'
                          : 'border border-[#8B5CF6]/60 bg-[#1E1235] text-[#C084FC] hover:bg-[#8B5CF6] hover:text-white active:scale-95',
                      )}
                    >
                      {isRecentlyAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>{isTr ? 'Eklendi' : 'Added'}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>{isTr ? 'Ekle' : 'Add'}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })
            )
          ) : filteredTemplates.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-[#8B7D9E]">
              <LayoutTemplate className="h-8 w-8 mb-2 opacity-50" />
              <p className="text-xs font-mono">
                {isTr ? 'Şablon bulunamadı.' : 'No templates found.'}
              </p>
            </div>
          ) : (
            filteredTemplates.map((template) => (
              <div
                key={template.id}
                className="rounded-[2px] border border-[#2B1A42] bg-[#120A21] p-3 space-y-2 hover:border-[#8B5CF6]/60 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Zap className="h-3.5 w-3.5 text-[#C084FC]" />
                    <h4 className="text-xs font-bold text-[#F5F3FF]">{template.title}</h4>
                  </div>
                  <span className="rounded-[2px] border border-[#2B1A42] bg-[#090514] px-1.5 py-0.5 text-[9px] font-mono text-[#8B7D9E]">
                    {template.moduleIds.length} {isTr ? 'Servis' : 'Services'}
                  </span>
                </div>
                <p className="text-[10px] text-[#A19BAF] line-clamp-2">
                  {template.description}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-[#2B1A42]">
                  <span className="text-[9px] font-mono text-[#8B7D9E]">
                    Min: {template.minRamGB}GB RAM
                  </span>
                  <button
                    onClick={() => handleApplyTemplate(template.id)}
                    className="flex items-center gap-1 rounded-[2px] bg-[#8B5CF6] hover:bg-[#7C3AED] px-2.5 py-1 text-xs font-mono font-bold text-white transition-all active:scale-95"
                  >
                    <span>{isTr ? 'Şablonu Yükle' : 'Load Stack'}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
