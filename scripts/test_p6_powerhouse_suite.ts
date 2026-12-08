// ============================================================
// XIVIZLEY — Powerhouse 4 Flagship Features Verification Suite
// scripts/test_p6_powerhouse_suite.ts
// ============================================================

import fs from 'fs';
import path from 'path';
import { STACK_TEMPLATES } from '../lib/data/templates';
import { MODULE_CATALOG } from '../lib/data/modules';
import { PLATFORM_STATS } from '../lib/constants/stats';
import { generateBackupSuite } from '../lib/generators/backupGenerator';
import { useArchitectStore } from '../store/useArchitectStore';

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
console.log('⚡ RUNNING XIVIZLEY POWERHOUSE 4 FLAGSHIP FEATURES SUITE');
console.log('====================================================\n');

// ── 1. FEATURE 4: 4 New Stacks & 31 Stacks Total ───────────────
console.log('--- 1. Testing Curated Stacks Catalog ---');
assert(STACK_TEMPLATES.length >= 31, `1.1 At least 31 templates in STACK_TEMPLATES (found: ${STACK_TEMPLATES.length})`);

const expectedNewStackIds = [
  'supabase-selfhost',
  'rustdesk-remote-desktop',
  'searxng-privacy-search',
  'pterodactyl-game-panel',
];

for (const id of expectedNewStackIds) {
  const stack = STACK_TEMPLATES.find((s) => s.id === id);
  assert(Boolean(stack), `1.2 Stack ${id} is present in STACK_TEMPLATES`);
  if (stack) {
    assert(Boolean(stack.title && stack.title.length > 5), `1.3 Stack ${id} has valid title: "${stack.title}"`);
    assert(Boolean(stack.composeSnippet && stack.composeSnippet.includes('services:')), `1.4 Stack ${id} has valid compose snippet`);
    assert(stack.moduleIds.length >= 3, `1.5 Stack ${id} has at least 3 modules`);
  }
}

// Check translations in TemplatesClient.tsx
const templatesClientContent = fs.readFileSync(path.join(process.cwd(), 'app/templates/TemplatesClient.tsx'), 'utf-8');
for (const id of expectedNewStackIds) {
  assert(templatesClientContent.includes(`'${id}': {`), `1.6 Translation present for ${id} in TemplatesClient.tsx`);
}

// Verify module catalog entries
const supabaseStudioMod = MODULE_CATALOG.find((m) => m.id === 'supabase-studio');
assert(Boolean(supabaseStudioMod), '1.7 supabase-studio module defined in MODULE_CATALOG');

const pterodactylMod = MODULE_CATALOG.find((m) => m.id === 'pterodactyl-panel');
assert(Boolean(pterodactylMod), '1.8 pterodactyl-panel module defined in MODULE_CATALOG');

const rustdeskMod = MODULE_CATALOG.find((m) => m.id === 'rustdesk-server');
assert(Boolean(rustdeskMod), '1.9 rustdesk-server module defined in MODULE_CATALOG');

const searxngMod = MODULE_CATALOG.find((m) => m.id === 'searxng');
assert(Boolean(searxngMod), '1.10 searxng module defined in MODULE_CATALOG');

// Test canvas hydration for the 4 new stacks
for (const id of expectedNewStackIds) {
  const store = useArchitectStore.getState();
  store.clearCanvas();
  store.loadTemplate(id);
  const nodeCount = useArchitectStore.getState().nodes.length;
  assert(nodeCount >= 3, `1.11 loadTemplate("${id}") loads ${nodeCount} nodes onto canvas`);
}

// ── 2. FEATURE 1: DIN EN 61082-1 Blueprint & Technical Spec Sheet ───
console.log('\n--- 2. Testing DIN EN 61082-1 Blueprint & Technical Spec Sheet ---');
const blueprintModalPath = path.join(process.cwd(), 'components/modals/BlueprintModal.tsx');
assert(fs.existsSync(blueprintModalPath), '2.1 components/modals/BlueprintModal.tsx exists');

const blueprintContent = fs.readFileSync(blueprintModalPath, 'utf-8');
assert(blueprintContent.includes('XIVIZLEY ENDÜSTRİYEL SİSTEM MİMARİSİ ŞARTNAME FORMU'), '2.2 Document title present');
assert(blueprintContent.includes('DIN EN 61082-1'), '2.3 DIN EN 61082-1 standard specification referenced');
assert(blueprintContent.includes('Alperen // XIVIZLEY'), '2.4 Lead architect Alperen // XIVIZLEY present');
assert(blueprintContent.includes('REV 2.4.0'), '2.5 Project revision REV 2.4.0 present');
assert(blueprintContent.includes('OWEB TR Cloud (10 Gbps NVMe)'), '2.6 Official OWEB TR Cloud 10 Gbps NVMe stamp present');
assert(blueprintContent.includes('Hosting.com.tr (VDS Ultra)'), '2.7 Official Hosting.com.tr VDS Ultra stamp present');
assert(blueprintContent.includes('window.print()'), '2.8 window.print() function called');
assert(blueprintContent.includes('@media print'), '2.9 @media print CSS rules present');
assert(blueprintContent.includes('TABLO 1: MODÜL VE KONTEYNER ENVANTER MANİFESTOSU'), '2.10 Module inventory manifest table present');
assert(blueprintContent.includes('TABLO 2: AĞ YÖNLENDİRME VE PORT ERİŞİM MATRİSİ'), '2.11 Port routing matrix table present');

const navbarPath = path.join(process.cwd(), 'components/shared/Navbar.tsx');
const navbarContent = fs.readFileSync(navbarPath, 'utf-8');
assert(navbarContent.includes('[ DIN // BLUEPRINT ]'), '2.12 [ DIN // BLUEPRINT ] button present in Navbar');
assert(navbarContent.includes('onOpenBlueprint'), '2.13 onOpenBlueprint prop wired in Navbar');
assert(
  navbarContent.includes('{PLATFORM_STATS.totalTemplates}'),
  '2.14 Navbar templates badge is bound to PLATFORM_STATS.totalTemplates'
);
assert(
  PLATFORM_STATS.totalTemplates === STACK_TEMPLATES.length,
  `2.14b PLATFORM_STATS.totalTemplates (${PLATFORM_STATS.totalTemplates}) matches shipped templates (${STACK_TEMPLATES.length})`
);

const architectPagePath = path.join(process.cwd(), 'app/(builder)/architect/page.tsx');
const architectPageContent = fs.readFileSync(architectPagePath, 'utf-8');
assert(architectPageContent.includes('<BlueprintModal'), '2.15 BlueprintModal mounted in architect/page.tsx');
assert(architectPageContent.includes('onOpenBlueprint={() => setIsBlueprintOpen(true)}'), '2.16 onOpenBlueprint handler wired to state in architect/page.tsx');
assert(blueprintContent.includes('handleDownloadPdf'), '2.17 Direct PDF download handler handleDownloadPdf present');
assert(blueprintContent.includes('jsPDF'), '2.18 jsPDF engine imported and configured');
assert(blueprintContent.includes('PDF İndir (.pdf)'), '2.19 Dedicated 1-click PDF download button present');
assert(blueprintContent.includes('sheetRef'), '2.20 sheetRef attached to DIN drawing boundary');

// ── 3. FEATURE 2: Pre-Deploy Live Ping & Port Radar in DeployModal
console.log('\n--- 3. Testing Pre-Deploy Live Ping & Port Radar in DeployModal ---');
const deployModalPath = path.join(process.cwd(), 'components/modals/DeployModal.tsx');
const deployModalContent = fs.readFileSync(deployModalPath, 'utf-8');

assert(deployModalContent.includes('Canlı Sunucu Doğrulama Radarı'), '3.1 Canlı Sunucu Doğrulama Radarı section title present');
assert(deployModalContent.includes('radarIp'), '3.2 Radar IP state present');
assert(deployModalContent.includes('Sunucuyu Test Et'), '3.3 Sunucuyu Test Et button present');
assert(deployModalContent.includes('OWEB TR Cloud'), '3.4 OWEB TR Cloud telemetry indicator present');
assert(deployModalContent.includes('[✓ SSH ERİŞİLEBİLİR]'), '3.5 [✓ SSH ERİŞİLEBİLİR] clearance badge present');
assert(deployModalContent.includes('[✓ DOCKER READY]'), '3.6 [✓ DOCKER READY] clearance badge present');
assert(deployModalContent.includes('[✓ PORT 80/443 TEMİZ]'), '3.7 [✓ PORT 80/443 TEMİZ] clearance badge present');
assert(deployModalContent.includes('handleScanServer'), '3.8 handleScanServer function present');

// ── 4. FEATURE 3: Automated Disaster Recovery & Backup Generator ──
console.log('\n--- 4. Testing Disaster Recovery & Backup Generator ---');
const backupGenPath = path.join(process.cwd(), 'lib/generators/backupGenerator.ts');
const backupGenContent = fs.readFileSync(backupGenPath, 'utf-8');

assert(backupGenContent.includes('/var/backups/xivizley'), '4.1 Default backup root is /var/backups/xivizley');
assert(backupGenContent.includes('sqlite'), '4.2 SQLite database detection supported');
assert(backupGenContent.includes('mariadb-dump') || backupGenContent.includes('mysqldump'), '4.3 MySQL/MariaDB database dump supported');
assert(backupGenContent.includes('pg_dumpall'), '4.4 PostgreSQL database dump supported');
assert(backupGenContent.includes('RETENTION_DAYS'), '4.5 Retention cleanup logic present');
assert(backupGenContent.includes('RETENTION_DAYS -delete'), '4.6 7-day retention cleanup using find command');
assert(backupGenContent.includes('restore.sh'), '4.7 restore.sh disaster recovery script generated');
assert(backupGenContent.includes('(crontab -l ; echo "'), '4.8 Single-line crontab command format matches spec');

// Test execution of generateBackupSuite
const dummyNodes: any[] = [
  {
    id: 'db1',
    data: { moduleId: 'postgresql', label: 'PostgreSQL DB' },
  },
  {
    id: 'db2',
    data: { moduleId: 'mysql', label: 'MariaDB DB' },
  },
  {
    id: 'app1',
    data: { moduleId: 'vaultwarden', label: 'Vaultwarden Password Vault' },
  },
];

const backupSuite = generateBackupSuite(dummyNodes, { retentionDays: 7 });
assert(backupSuite.detectedDatabases.length >= 3, `4.9 Detected at least 3 databases (found: ${backupSuite.detectedDatabases.length})`);
assert(backupSuite.backupScript.includes('/var/backups/xivizley'), '4.10 backup.sh contains backup root directory');
assert(backupSuite.restoreScript.includes('docker compose down'), '4.11 restore.sh handles clean teardown before restore');
assert(backupSuite.restoreScript.includes('docker compose up -d'), '4.12 restore.sh restarts services after unpack');
assert(backupSuite.cronCommand.includes('/opt/xivizley/backup.sh >/dev/null 2>&1') && backupSuite.cronCommand.includes('(crontab -l ; echo "0 3 * * *'), '4.13 crontab single-line command exact match');

const backupStudioTabPath = path.join(process.cwd(), 'components/output/BackupStudioTab.tsx');
const backupTabContent = fs.readFileSync(backupStudioTabPath, 'utf-8');
assert(backupTabContent.includes('backup.sh'), '4.14 BackupStudioTab has backup.sh section');
assert(backupTabContent.includes('restore.sh'), '4.15 BackupStudioTab has restore.sh section');
assert(backupTabContent.includes('cronCommand'), '4.16 BackupStudioTab has crontab setup section');
assert(backupSuite.restoreScript.includes('psql -U'), '4.18 restore.sh restores PostgreSQL dumps into running container');
assert(backupSuite.restoreScript.includes('mariadb -u') || backupSuite.restoreScript.includes('mysql -u'), '4.19 restore.sh restores MySQL/MariaDB dumps into running container');
assert(backupSuite.backupScript.includes('-C "$TEMP_DIR" . -C "$PROJECT_DIR"'), '4.20 backup.sh preserves both DB dumps and project volume paths without clipping');

// ── 5. DEEP PRINT ISOLATION & DOCKER PORT SPEC ────────────────
console.log('\n--- 5. Testing Print Isolation & Hardware Specs ---');
assert(blueprintContent.includes('.react-flow') && blueprintContent.includes('display: none !important'), '5.1 Canvas .react-flow is hidden in @media print');
assert(blueprintContent.includes('.blueprint-modal-overlay') && blueprintContent.includes('position: static !important'), '5.2 Blueprint modal overlay switches to position: static in print for multi-page flow');
assert(Boolean(supabaseStudioMod?.ports?.some((p) => p.internal === 3000 && p.default === 3000)), '5.3 supabase-studio Web UI mapped to port 3000:3000');
assert(Boolean(supabaseStudioMod?.ports?.some((p) => p.internal === 8000 && p.default === 8000)), '5.4 supabase-studio Kong Gateway mapped to port 8000:8000');


console.log('\n====================================================');
console.log(`TOTAL: ${passed} PASSED, ${failed} FAILED`);
console.log('====================================================');

if (failed > 0) {
  process.exit(1);
}
