import { CATALOG_MODULE_COUNT, CATALOG_TEMPLATE_COUNT } from './catalog-counts';

/**
 * Single source of truth for platform statistics and catalog numbers.
 *
 * The counts are DERIVED from the real catalogs (never hand-typed) so the
 * landing page, /architect sidebar, mobile drawer and the CLI manifest can
 * never advertise a different number than the app can actually deploy.
 *
 * Derivation happens at BUILD time through `npm run sync:counts`
 * (scripts/sync-catalog-counts.mts), which regenerates
 * `lib/constants/catalog-counts.ts` from MODULE_CATALOG and STACK_TEMPLATES.
 * Keeping the numbers in a generated file means client bundles do not have to
 * ship the ~4000-line module catalog just to render a count.
 * `pack-*` entries are bundle presets over existing modules and are excluded
 * from the count on purpose: they are shortcuts, not extra services.
 */
const TOTAL_MODULES = CATALOG_MODULE_COUNT;
const TOTAL_TEMPLATES = CATALOG_TEMPLATE_COUNT;

export const PLATFORM_STATS = {
  totalModules: TOTAL_MODULES,
  totalTemplates: TOTAL_TEMPLATES,
  modulesDisplay: String(TOTAL_MODULES),
  templatesDisplay: String(TOTAL_TEMPLATES),
  // Single source of truth for the Suite release label/stage.
  // Keep every UI reference (landing, /suite, navbar, installer) fed from here
  // so the public version can never drift out of sync again.
  suiteVersion: 'v1.0',
  suiteStage: 'Stable',
  suiteLabel: 'v1.0',
  suiteInstallCmd: 'curl -fsSL https://xivizley.com.tr/suite/install | sudo bash',
  // Product Architecture Pillars
  architechName: 'XIVIZLEY Architech',
  spaceName: 'XIVIZLEY Space',
  engineName: 'XIVIZLEY Engine',
  sentinelName: 'XIVIZLEY Sentinel',
  taglineTr: `XIVIZLEY, ${TOTAL_MODULES} Docker servisini görsel tuvalde sürükle-bırak bağlayıp tek SSH komutuyla VDS'e kuran, ücretsiz ve MIT lisanslı self-host mimarlık aracıdır.`,
  taglineEn: `XIVIZLEY is a free, visual Docker Compose architect with deterministic port conflict detection, DIN EN 61082-1 hardware sizing radar, and 1-click SSH deployment for ${TOTAL_MODULES} containers.`,
} as const;
