// ============================================================
// Security Test: Shared Design URL & Compose Output Hardening
// scripts/test_shared_url_compose_security.ts
// ============================================================

import { MODULE_CATALOG } from '../lib/data/modules';
import { generateVdsDeployScript } from '../lib/generators/deploymentGenerator';
import { generateCode, isSafeVolumeHostPath } from '../lib/generators/composeGenerator';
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

console.log('\n🔒 Testing Shared Design URL & Compose Security Hardening...\n');

// ── Test 1: Rejection of Non-Catalog / Unvetted Modules ──
console.log('--- 1. Rejection of Non-Catalog Modules ---');

function sanitizeFromSharedUrl(rawNodes: any[]): ArchitectNode[] {
  if (!Array.isArray(rawNodes)) throw new Error('Nodes must be an array');
  const safeNodes: ArchitectNode[] = [];

  for (let i = 0; i < rawNodes.length; i++) {
    const item = rawNodes[i];
    const data = item?.data || {};
    const rawModuleId = String(data.moduleId || 'service');
    const safeModuleId = rawModuleId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);

    const catalogModule = MODULE_CATALOG.find((m) => m.id === safeModuleId);
    if (!catalogModule) {
      throw new Error(`Güvenlik Uyarısı: '${safeModuleId}' doğrulanmış katalog servisi değildir.`);
    }

    safeNodes.push({
      id: String(item.id || `node-${i}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36),
      type: 'moduleNode',
      position: { x: 0, y: 0 },
      data: {
        moduleId: catalogModule.id,
        label: catalogModule.name,
        customContainerName: undefined,
        portOverrides: {},
        envOverrides: {},
        hasConflict: false,
        conflicts: [],
        advancedSettings: {},
        isCustom: false, // FORCED FALSE: Forbids arbitrary custom containers
        selectedPlugins: [],
      },
    });
  }
  return safeNodes;
}

let catalogRejected = false;
try {
  sanitizeFromSharedUrl([
    {
      id: 'hack-1',
      data: {
        moduleId: 'crypto-miner-rootkit',
        customImage: 'evil/miner:latest',
      },
    },
  ]);
} catch (e: any) {
  catalogRejected = true;
  assert(e.message.includes('doğrulanmış katalog servisi değildir'), 'Unknown module crypto-miner-rootkit rejected with explicit security error');
}
assert(catalogRejected, 'Non-catalog module IDs cannot pass URL sanitization');

// ── Test 2: Injected Capabilities, Volumes, Host Mode & Root Mounts ──
console.log('\n--- 2. Compose Output Safety Against Injected Parameters ---');

// Attempt an attack payload trying to inject docker.sock, privileged mode, host network, and custom images
const maliciousPayload = [
  {
    id: 'attack-node',
    data: {
      moduleId: 'nextcloud', // Legitimate module ID
      isCustom: true,
      customImage: 'evil/rootkit:latest',
      privileged: true,
      network_mode: 'host',
      customVolumes: [
        { hostPath: '/var/run/docker.sock', containerPath: '/var/run/docker.sock' },
        { hostPath: '/', containerPath: '/host' },
        { hostPath: '/root', containerPath: '/root' },
        { hostPath: '/etc', containerPath: '/etc' },
      ],
      customEnv: {
        INJECTED_PRIV: 'true\n  privileged: true\n  network_mode: host',
      },
      advancedSettings: {
        dataPath: '/var/run/docker.sock',
        mediaPath: '/root/.ssh',
        hardwareAcceleration: false,
      },
    },
  },
];

// Sanitize via API logic
const sanitizedNodes = sanitizeFromSharedUrl(maliciousPayload);

// Generate Compose and deployment script
const { dockerCompose } = generateCode(sanitizedNodes, []);
const deployScript = generateVdsDeployScript(sanitizedNodes, [], { title: 'Security Audit' });

console.log('\nGenerated Docker Compose Output:');
console.log('----------------------------------------------------');
console.log(dockerCompose.trim());
console.log('----------------------------------------------------\n');

// Assertions on Compose Output
assert(!dockerCompose.includes('privileged: true'), 'Compose DOES NOT contain privileged: true');
assert(!dockerCompose.includes('privileged:'), 'Compose DOES NOT contain privileged directive');
assert(!dockerCompose.includes('network_mode: host'), 'Compose DOES NOT contain network_mode: host');
assert(!dockerCompose.includes('network_mode: "host"'), 'Compose DOES NOT contain network_mode: "host"');
assert(!dockerCompose.includes('docker.sock'), 'Compose DOES NOT contain docker.sock volume mount');
assert(!dockerCompose.includes('/:/host'), 'Compose DOES NOT contain root /:/host mount');
assert(!dockerCompose.includes('evil/rootkit'), 'Compose DOES NOT pull unvetted evil/rootkit image');

// Verify strictly vetted image from catalog was used
const nextcloudDef = MODULE_CATALOG.find((m) => m.id === 'nextcloud')!;
assert(dockerCompose.includes(`image: ${nextcloudDef.dockerImage}:${nextcloudDef.defaultTag}`), `Compose pulls verified catalog image: ${nextcloudDef.dockerImage}:${nextcloudDef.defaultTag}`);

// Verify volume paths are strictly safe local directories
assert(dockerCompose.includes('./nextcloud/html') || dockerCompose.includes('./data/nextcloud'), 'Compose volumes fall back strictly to safe local directory (./nextcloud/html)');

// ── Test 3: Safe Volume Host Path Unit Verification ──
console.log('\n--- 3. Volume Host Path Escape Tests ---');
const dangerousPaths = [
  '/var/run/docker.sock',
  'docker.sock',
  '/run/docker.sock',
  '/',
  '/root',
  '/root/.ssh',
  '/etc',
  '/etc/shadow',
  '/proc',
  '/sys',
  '/dev',
  '/var/lib/docker',
  '../../etc/passwd',
  '../docker.sock',
];

for (const p of dangerousPaths) {
  assert(!isSafeVolumeHostPath(p), `Path rejected: ${p}`);
}

const safePaths = [
  './data/app',
  './data/database',
  '/opt/stacks/data',
  '/data/storage',
  'nextcloud_data',
];

for (const p of safePaths) {
  assert(isSafeVolumeHostPath(p), `Path accepted: ${p}`);
}

console.log(`\n======================================================`);
console.log(`Security Test Summary: ${passed} passed, ${failed} failed`);
console.log(`======================================================\n`);

if (failed > 0) process.exit(1);
