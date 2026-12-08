// ============================================================
// Regression Test: Resource Fallback Parity & Host-Runtime Modules
// scripts/test_module_resource_parity.ts
//   npx tsx scripts/test_module_resource_parity.ts
// ============================================================

import { MODULE_CATALOG } from '../lib/data/modules';
import { generateCode } from '../lib/generators/composeGenerator';
import {
  FALLBACK_RESOURCES,
  calculateHardwareEstimate,
  resolveModuleResources,
} from '../lib/utils/hardwareEstimator';
import type { ArchitectNode } from '../lib/types';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ✓ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`  ✗ [FAIL] ${testName}${detail ? ` - ${detail}` : ''}`);
    failed++;
  }
}

function makeNode(id: string, moduleId: string, label: string): ArchitectNode {
  return {
    id,
    type: 'moduleNode',
    position: { x: 0, y: 0 },
    data: { moduleId, label, isCustom: false, portOverrides: {}, envOverrides: {} },
  } as unknown as ArchitectNode;
}

console.log('\n🧮 Testing resource-fallback parity & host-runtime handling...\n');

// ── 1. Fallback resolution order ──
console.log('--- 1. resolveModuleResources precedence ---');

const unknown = resolveModuleResources('this-module-does-not-exist');
assert(
  unknown.ramMB === FALLBACK_RESOURCES.ramMB &&
    unknown.cpuCores === FALLBACK_RESOURCES.cpuCores &&
    unknown.diskGB === FALLBACK_RESOURCES.diskGB,
  'Unknown module falls back to the shared FALLBACK_RESOURCES constant',
  JSON.stringify(unknown)
);

const fromDefaults = resolveModuleResources('ubuntu-server');
assert(fromDefaults.ramMB === 512, 'ubuntu-server resolves from DEFAULT_MODULE_RESOURCES (512 MB)', `${fromDefaults.ramMB} MB`);

const catalogWins = resolveModuleResources('whatever', { ramMB: 999, cpuCores: 2, diskGB: 3 });
assert(catalogWins.ramMB === 999, 'Explicit catalog resources win over the default map', `${catalogWins.ramMB} MB`);

// ── 2. Canvas estimate matches the sum of resolved resources ──
console.log('\n--- 2. Estimator totals ---');

const stack = [
  makeNode('n1', 'ubuntu-server', 'Ubuntu Server'),
  makeNode('n2', 'docker', 'Docker Engine'),
  makeNode('n3', 'nginx-proxy-manager', 'Nginx Proxy Manager'),
  makeNode('n4', 'ollama-ai', 'Ollama AI'),
  makeNode('n5', 'open-webui', 'Open WebUI'),
];

const manualRam = stack.reduce((sum, n) => {
  const def = MODULE_CATALOG.find((m) => m.id === n.data.moduleId);
  return sum + resolveModuleResources(n.data.moduleId, def?.resources).ramMB;
}, 0);
const estimate = calculateHardwareEstimate(stack, 'en');

assert(
  estimate.totalRamMB === manualRam,
  'Estimator total equals the sum of resolved resources',
  `${estimate.totalRamMB} MB vs ${manualRam} MB`
);
assert(
  estimate.totalRamMB === 3840,
  'Reference stack (5 modules) estimates 3840 MB / 3.8 GB',
  `${estimate.totalRamMB} MB`
);
assert(
  estimate.totalRamGB === '3.8',
  'Reference stack totalRamGB is formatted as 3.8',
  `${estimate.totalRamGB} GB`
);
assert(
  estimate.totalCpuCores === 5,
  'Reference stack totalCpuCores is exactly 5 vCPU',
  `${estimate.totalCpuCores} vCPU`
);
assert(
  resolveModuleResources('docker').ramMB === 256,
  'Docker Engine resolves to exactly 256 MB on all surfaces (no 384 MB fallback deviation)',
  `${resolveModuleResources('docker').ramMB} MB`
);

// ── 3. Docker Engine must never become a compose service ──
console.log('\n--- 3. Host-runtime modules produce no compose service ---');

const { dockerCompose } = generateCode(stack, []);
assert(!dockerCompose.includes('image: :'), 'Compose output contains no empty image reference');
assert(
  !/^\s{2}docker-engine:/m.test(dockerCompose),
  'Docker Engine is not emitted as its own service block'
);
assert(
  dockerCompose.includes('image: jc21/nginx-proxy-manager'),
  'Container modules still emit their pinned image'
);

console.log(`\n======================================================`);
console.log(`Resource Parity Test Summary: ${passed} passed, ${failed} failed`);
console.log(`======================================================\n`);

if (failed > 0) process.exit(1);
