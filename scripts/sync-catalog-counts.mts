/**
 * XIVIZLEY — Katalog sayaç üreteci (codegen)
 * scripts/sync-catalog-counts.mts
 *
 * Kullanım:
 *   npm run sync:counts    → lib/constants/catalog-counts.ts dosyasını yeniden üretir
 *   npm run check:counts    → dosya katalogla uyumlu mu kontrol eder (CI için, exit 1)
 *
 * Neden codegen: pazarlama metinlerindeki sayılar (ör. modül sayısı) doğrudan
 * MODULE_CATALOG / STACK_TEMPLATES'ten türetilmeli. Sayıyı çalışma zamanında
 * hesaplamak ~4000 satırlık modül kataloğunu her sayfanın client bundle'ına
 * taşır; bu yüzden sayılar build öncesinde üretilip sabit olarak yazılır.
 * Tek doğruluk kaynağı yine katalogdur: `npm run build` (prebuild) bu dosyayı
 * otomatik tazeler.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODULE_CATALOG } from '../lib/data/modules';
import { STACK_TEMPLATES } from '../lib/data/templates';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const target = path.join(root, 'lib', 'constants', 'catalog-counts.ts');

// `pack-*` kayıtları mevcut modüllerin kısayol paketleridir; dağıtılabilir
// servis sayısına eklenmezler.
const deployableModules = MODULE_CATALOG.filter((mod) => !mod.id.startsWith('pack-'));
const moduleCount = deployableModules.length;
const templateCount = STACK_TEMPLATES.length;

const generated = `// ============================================================
// XIVIZLEY — Catalog Counts (AUTO-GENERATED, DO NOT EDIT)
// lib/constants/catalog-counts.ts
//
// Bu dosya \`npm run sync:counts\` ile MODULE_CATALOG ve STACK_TEMPLATES
// üzerinden üretilir. Elle düzenlemeyin: \`npm run build\` öncesinde
// (prebuild) otomatik yenilenir, \`npm run check:counts\` ise güncelliğini
// doğrular. Katalogdaki \`pack-*\` paketleri (mevcut modüllerin kısayolu)
// sayıma dahil edilmez.
// ============================================================

/** MODULE_CATALOG içindeki dağıtılabilir modül sayısı (pack-* hariç). */
export const CATALOG_MODULE_COUNT = ${moduleCount};

/** STACK_TEMPLATES içindeki hazır mimari şablon sayısı. */
export const CATALOG_TEMPLATE_COUNT = ${templateCount};
`;

const checkOnly = process.argv.includes('--check');
const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf-8') : '';

if (current === generated) {
  console.log(
    `[catalog-counts] Güncel: ${moduleCount} modül (pack-* hariç), ${templateCount} şablon.`
  );
  process.exit(0);
}

if (checkOnly) {
  console.error(
    '[catalog-counts] HATA: lib/constants/catalog-counts.ts katalogla uyumsuz.\n' +
      `  Beklenen: ${moduleCount} modül, ${templateCount} şablon.\n` +
      '  Düzeltmek için: npm run sync:counts'
  );
  process.exit(1);
}

fs.writeFileSync(target, generated, 'utf-8');
console.log(
  `[catalog-counts] Yazıldı → lib/constants/catalog-counts.ts (${moduleCount} modül, ${templateCount} şablon).`
);
