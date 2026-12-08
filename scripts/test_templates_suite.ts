// ============================================================
// XIVIZLEY — Templates Suite Verification Test
// scripts/test_templates_suite.ts
// ============================================================

import { STACK_TEMPLATES, TEMPLATE_CATEGORIES, type TemplateCategory } from '../lib/data/templates';
import { useArchitectStore } from '../store/useArchitectStore';
import { getTemplateSponsor } from '../lib/config/sponsors';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: unknown) {
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${testName}`, detail || '');
    failed++;
  }
}

console.log('====================================================');
console.log('🧪 RUNNING XIVIZLEY TEMPLATES COMPREHENSIVE SUITE');
console.log('====================================================\n');

// 1. STACK_TEMPLATES Data Integrity
assert(STACK_TEMPLATES.length >= 21, `1.1 Minimum 21 templates exist (found: ${STACK_TEMPLATES.length})`);

STACK_TEMPLATES.forEach((tpl, idx) => {
  assert(Boolean(tpl.id && tpl.id.length > 2), `1.2.${idx} Template ${tpl.id} has valid id`);
  assert(Boolean(tpl.title && tpl.title.length > 3), `1.3.${idx} Template ${tpl.id} has valid title`);
  assert(Boolean(tpl.subtitle && tpl.subtitle.length > 3), `1.4.${idx} Template ${tpl.id} has valid subtitle`);
  assert(Boolean(tpl.description && tpl.description.length > 10), `1.5.${idx} Template ${tpl.id} has valid description`);
  assert(tpl.minRamGB > 0, `1.6.${idx} Template ${tpl.id} has positive minRamGB (${tpl.minRamGB})`);
  assert(Array.isArray(tpl.tags) && tpl.tags.length > 0, `1.7.${idx} Template ${tpl.id} has tags`);
  assert(Array.isArray(tpl.moduleIds) && tpl.moduleIds.length > 0, `1.8.${idx} Template ${tpl.id} has moduleIds`);
  assert(Boolean(tpl.composeSnippet && tpl.composeSnippet.includes('services:')), `1.9.${idx} Template ${tpl.id} has valid composeSnippet`);
});

// 2. Categories Coverage
const knownCatIds = new Set(TEMPLATE_CATEGORIES.map(c => c.id));
assert(knownCatIds.has('all'), '2.1 Category "all" exists');
assert(knownCatIds.has('web'), '2.2 Category "web" exists');
assert(knownCatIds.has('ai'), '2.3 Category "ai" exists');
assert(knownCatIds.has('ecommerce'), '2.4 Category "ecommerce" exists');
assert(knownCatIds.has('media'), '2.5 Category "media" exists');
assert(knownCatIds.has('security'), '2.6 Category "security" exists');
assert(knownCatIds.has('game'), '2.7 Category "game" exists');
assert(knownCatIds.has('devops'), '2.8 Category "devops" exists');
assert(knownCatIds.has('enterprise'), '2.9 Category "enterprise" exists');

STACK_TEMPLATES.forEach((tpl) => {
  assert(knownCatIds.has(tpl.category), `2.10 Template ${tpl.id} category "${tpl.category}" is defined in TEMPLATE_CATEGORIES`);
});

// 3. Canvas Hydration / loadTemplate Verification
console.log('\n--- Testing useArchitectStore.loadTemplate for all stacks ---');
STACK_TEMPLATES.forEach((tpl) => {
  const store = useArchitectStore.getState();
  store.clearCanvas();
  store.loadTemplate(tpl.id);
  const currentNodes = useArchitectStore.getState().nodes;
  assert(currentNodes.length > 0, `3.1 loadTemplate("${tpl.id}") instantiated ${currentNodes.length} nodes on canvas`);
});

// 4. Filtering Logic Verification
console.log('\n--- Testing Search & Filter Logic ---');
const filterBy = (query: string, cat: TemplateCategory = 'all', proOnly = false) => {
  const q = query.toLowerCase().trim();
  return STACK_TEMPLATES.filter((tpl) => {
    const matchesCat = cat === 'all' || tpl.category === cat;
    const matchesPro = !proOnly || tpl.isPro;
    const matchesSearch =
      q === '' ||
      tpl.title.toLowerCase().includes(q) ||
      tpl.subtitle.toLowerCase().includes(q) ||
      tpl.description.toLowerCase().includes(q) ||
      tpl.tags.some((tag) => tag.toLowerCase().includes(q));
    return matchesCat && matchesPro && matchesSearch;
  });
};

assert(filterBy('', 'all', false).length === STACK_TEMPLATES.length, '4.1 Empty query returns all templates');
assert(filterBy('minecraft').length >= 1, '4.2 Search "minecraft" finds results');
assert(filterBy('ollama').length >= 1, '4.3 Search "ollama" finds results');
assert(filterBy('wordpress').length >= 1, '4.4 Search "wordpress" finds results');
assert(filterBy('', 'ai').every(t => t.category === 'ai'), '4.5 Category "ai" filter strictly matches category');
assert(filterBy('', 'game').every(t => t.category === 'game'), '4.6 Category "game" filter strictly matches category');
assert(filterBy('', 'all', true).every(t => t.isPro), '4.7 Pro filter strictly returns isPro === true');

// 5. Sponsors Verification
console.log('\n--- Testing Sponsor Associations ---');
const sponsoredTemplates = STACK_TEMPLATES.filter(tpl => getTemplateSponsor(tpl.id) !== null);
assert(sponsoredTemplates.length >= 4, `5.1 Found ${sponsoredTemplates.length} sponsored templates`);
sponsoredTemplates.forEach(tpl => {
  const sp = getTemplateSponsor(tpl.id)!;
  assert(Boolean(sp.sponsorName), `5.2 Template ${tpl.id} sponsor name present`);
  assert(Boolean(sp.affiliateUrl && sp.affiliateUrl.startsWith('https://')), `5.3 Template ${tpl.id} affiliate URL valid`);
});

// 6. Source Code Visual Discipline & Typography Checks
console.log('\n--- Testing Visual Discipline & Palette Integrity ---');
import * as fs from 'fs';
import * as path from 'path';

const clientSource = fs.readFileSync(path.join(__dirname, '../app/templates/TemplatesClient.tsx'), 'utf-8');
const pageSource = fs.readFileSync(path.join(__dirname, '../app/templates/page.tsx'), 'utf-8');

assert(!clientSource.includes('blur-[140px]') && !clientSource.includes('blur-[100px]'), '6.1 Zero blurry aurora glow spots in TemplatesClient');
assert(!clientSource.includes('from-indigo-400') && !clientSource.includes('from-indigo-500'), '6.2 Zero rainbow gradients in TemplatesClient');
assert(!clientSource.includes('rounded-3xl') && !clientSource.includes('rounded-2xl'), '6.3 Zero rounded-3xl or rounded-2xl in TemplatesClient');
assert(!clientSource.includes("from 'lucide-react'"), '6.4 Zero lucide-react icon imports in TemplatesClient');
assert(clientSource.includes('#090514'), '6.5 Obsidian Void #090514 used as base in TemplatesClient');
assert(clientSource.includes('#120A21'), '6.6 Deep Amethyst #120A21 used for plates in TemplatesClient');
assert(clientSource.includes('#2B1A42'), '6.7 1px DIN ruler grid #2B1A42 used in TemplatesClient');
assert(clientSource.includes('var(--font-serif'), '6.8 Newsreader editorial serif configured in TemplatesClient');
assert(pageSource.includes('#090514'), '6.9 Obsidian Void #090514 used in page.tsx');
assert(pageSource.includes('DIN EN 61082-1 INDUSTRIAL SPEC'), '6.10 DIN EN 61082-1 schematic footer present in page.tsx');

// Check that every STACK_TEMPLATE has an English entry in TemplatesClient
STACK_TEMPLATES.forEach(tpl => {
  assert(clientSource.includes(`'${tpl.id}': {`), `6.11 Translation present for ${tpl.id} in TemplatesClient`);
});

console.log('\n====================================================');
console.log(`TOTAL: ${passed} PASSED, ${failed} FAILED`);
console.log('====================================================');

if (failed > 0) {
  process.exit(1);
}

