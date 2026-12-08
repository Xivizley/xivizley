// ============================================================
// XIVIZLEY — P3 Test Suite Verification (Real VDS Deployment Engine)
// scripts/test_p3_suite.ts
// ============================================================

import {
  generateVdsDeployScript,
  generateDeploymentReadme,
  generateDeploymentPackage,
  extractRequiredHostPorts,
} from '../lib/generators/deploymentGenerator';
import { generateCode } from '../lib/generators/composeGenerator';
import { PREDEFINED_TEMPLATES } from '../lib/data/templates';
import { MODULE_CATALOG } from '../lib/data/modules';
import type { ArchitectNode, ArchitectEdge } from '../lib/types';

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
console.log('🚀 RUNNING XIVIZLEY 2.0 P3 VDS DEPLOYMENT TEST SUITE');
console.log('====================================================\n');

// Sample Test Stack
const testNodes: ArchitectNode[] = [
  {
    id: 'node-adguard',
    type: 'moduleNode',
    position: { x: 0, y: 0 },
    data: {
      moduleId: 'adguard-home',
      label: 'AdGuard Home',
      portOverrides: { 53: 53, 80: 8053 },
      envOverrides: { TZ: 'Europe/Istanbul' },
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  },
  {
    id: 'node-nginx',
    type: 'moduleNode',
    position: { x: 250, y: 0 },
    data: {
      moduleId: 'nginx-proxy-manager',
      label: 'Nginx Proxy Manager',
      portOverrides: { 80: 80, 81: 81, 443: 443 },
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  },
  {
    id: 'node-custom',
    type: 'moduleNode',
    position: { x: 500, y: 0 },
    data: {
      moduleId: 'custom',
      label: 'Custom Web API',
      portOverrides: {},
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
      isCustom: true,
      customImage: 'myrepo/api:v1.0',
      customContainerName: 'custom-web-api',
      customPorts: [{ host: 4000, container: 4000, protocol: 'tcp' }],
    },
  },
];

const testEdges: ArchitectEdge[] = [
  {
    id: 'edge-nginx-adguard',
    source: 'node-nginx',
    target: 'node-adguard',
  },
];

const script = generateVdsDeployScript(testNodes, testEdges, { title: 'Test Homelab Stack' });
const readme = generateDeploymentReadme(testNodes, 'Test Homelab Stack');
const pkg = generateDeploymentPackage(testNodes, testEdges, 'Test Homelab Stack');

// ── TEST 1: Script Header & Safety Directives ─────────────────
try {
  assert(script.startsWith('#!/usr/bin/env bash'), '1.1 Safety: Starts with valid bash shebang');
  assert(script.includes('set -euo pipefail'), '1.2 Safety: Strict error handling mode (set -euo pipefail)');
  assert(script.includes("trap 'catch_error $? $LINENO' ERR"), '1.3 Safety: ERR trap configured for line-level error tracing');
} catch (e: unknown) {
  assert(false, 'TEST 1 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 2: CLI Options Support (--yes, --check, --no-install, --help) ──
try {
  assert(script.includes('--yes|-y)'), '2.1 CLI Flags: --yes / -y flag supported');
  assert(script.includes('--check|-c)'), '2.2 CLI Flags: --check / -c flag supported');
  assert(script.includes('--no-install)'), '2.3 CLI Flags: --no-install flag supported');
  assert(script.includes('--help|-h)'), '2.4 CLI Flags: --help / -h flag supported');
  assert(script.includes('CHECK_ONLY=true'), '2.5 CLI Flags: Check-only execution branch defined');
} catch (e: unknown) {
  assert(false, 'TEST 2 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 3: OS & Architecture Detection ───────────────────────
try {
  assert(script.includes('OS_TYPE="$(uname -s)"'), '3.1 OS Detection: uname -s inspection');
  assert(
    script.includes('!= "Linux"') && script.includes('Unsupported operating system'),
    '3.2 OS Detection: Rejects non-Linux platforms cleanly'
  );
  assert(script.includes('ARCH_TYPE="$(uname -m)"'), '3.3 OS Detection: Architecture inspection');
  assert(script.includes('if [[ "${EUID}" -ne 0 ]]; then'), '3.4 Privilege Detection: Sudo / root check handled');
} catch (e: unknown) {
  assert(false, 'TEST 3 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 4: Docker & Docker Compose Verification ──────────────
try {
  assert(script.includes('command -v docker &>/dev/null'), '4.1 Docker Check: Docker presence check');
  assert(script.includes('docker info &>/dev/null'), '4.2 Docker Check: Docker daemon running verification');
  assert(script.includes('docker compose version &>/dev/null'), '4.3 Compose Check: Docker Compose v2 plugin check');
  assert(script.includes('command -v docker-compose &>/dev/null'), '4.4 Compose Check: Standalone docker-compose fallback');
} catch (e: unknown) {
  assert(false, 'TEST 4 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 5: Official Docker Installation (Ubuntu/Debian) ──────
try {
  assert(script.includes('download.docker.com/linux'), '5.1 Docker Install: Uses official Docker repository');
  assert(script.includes('/etc/apt/keyrings/docker.gpg'), '5.2 Docker Install: Secure GPG keyring configuration');
  assert(script.includes('docker-compose-plugin'), '5.3 Docker Install: Installs docker-compose-plugin package');
  assert(script.includes('if [[ "${ALLOW_INSTALL}" != "true" ]]; then'), '5.4 Docker Install: Respects --no-install flag');
} catch (e: unknown) {
  assert(false, 'TEST 5 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 6: Real-time Host Port Collision Check ───────────────
try {
  const ports = extractRequiredHostPorts(testNodes);
  assert(ports.some((p) => p.port === 53), '6.1 Port Extraction: Port 53 extracted');
  assert(ports.some((p) => p.port === 8053), '6.2 Port Extraction: Port 8053 extracted');
  assert(ports.some((p) => p.port === 80), '6.3 Port Extraction: Port 80 extracted');
  assert(ports.some((p) => p.port === 4000), '6.4 Port Extraction: Port 4000 extracted');

  assert(script.includes('command -v ss &>/dev/null'), '6.5 Port Check: ss network tool support');
  assert(script.includes('command -v lsof &>/dev/null'), '6.6 Port Check: lsof network tool support');
  assert(script.includes('PORT_CONFLICT_COUNT='), '6.7 Port Check: Aggregates port conflict count');
} catch (e: unknown) {
  assert(false, 'TEST 6 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 7: Docker Compose Config Validation ──────────────────
try {
  assert(script.includes('${COMPOSE_CMD} config -q'), '7.1 Compose Validation: Runs docker compose config -q before deploy');
  assert(script.includes('Invalid Docker Compose configuration'), '7.2 Compose Validation: Halts on invalid configuration');
} catch (e: unknown) {
  assert(false, 'TEST 7 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 8: Existing Containers Safety Check ──────────────────
try {
  assert(script.includes('docker ps -a --format'), '8.1 Existing Containers: Inspects existing container names');
  assert(!script.includes('docker system prune'), '8.2 Safety: No destructive docker system prune command');
  assert(!script.includes('docker rm -f $'), '8.3 Safety: No blind bulk container deletion');
} catch (e: unknown) {
  assert(false, 'TEST 8 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 9: Confirmation & Execution ──────────────────────────
try {
  assert(script.includes('${COMPOSE_CMD} pull'), '9.1 Deploy: Executes docker compose pull before starting');
  assert(script.includes('${COMPOSE_CMD} up -d'), '9.2 Deploy: Executes docker compose up -d');
  assert(script.includes('if [[ "${AUTO_CONFIRM}" != "true" ]]; then'), '9.3 Confirmation: Prompts user unless --yes is passed');
} catch (e: unknown) {
  assert(false, 'TEST 9 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 10: Health Check & Status Verification ───────────────
try {
  assert(script.includes('${COMPOSE_CMD} ps'), '10.1 Status: Displays container list with docker compose ps');
  assert(script.includes('State.Health'), '10.2 Health: Queries Docker healthcheck status');
  assert(script.includes('restarting'), '10.3 Health: Detects restart loops');
} catch (e: unknown) {
  assert(false, 'TEST 10 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 11: README & Deployment Package Generator ────────────
try {
  assert(readme.includes('# Test Homelab Stack — Deployment Guide'), '11.1 README: Contains title');
  assert(readme.includes('chmod +x deploy.sh'), '11.2 README: Contains quick start instructions');
  assert(readme.includes('./deploy.sh --check'), '11.3 README: Documents CLI options');

  assert(pkg.dockerCompose.includes('services:'), '11.4 Package: Includes valid dockerCompose');
  assert(pkg.deployScript.includes('#!/usr/bin/env bash'), '11.5 Package: Includes valid deployScript');
  assert(pkg.readme.includes('Quick Start'), '11.6 Package: Includes valid readme');
} catch (e: unknown) {
  assert(false, 'TEST 11 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 12: Real /api/run/raw Output Integration Test ────────
try {
  // Simulate client base64url payload as decoded by /api/run/raw route
  const payloadJson = JSON.stringify(testNodes);
  const base64Param = Buffer.from(payloadJson, 'utf-8').toString('base64url');

  const decodedNodes: ArchitectNode[] = JSON.parse(Buffer.from(base64Param, 'base64url').toString('utf-8'));
  const rawApiScript = generateVdsDeployScript(decodedNodes, testEdges, { title: 'XIVIZLEY API Test' });

  assert(rawApiScript.includes('set -euo pipefail'), '12.1 Raw API: generated raw script contains set -euo pipefail');
  assert(rawApiScript.includes("trap 'catch_error $? $LINENO' ERR"), '12.2 Raw API: generated raw script contains ERR trap');
  assert(rawApiScript.includes('--check|-c'), '12.3 Raw API: generated raw script contains --check option');
  assert(rawApiScript.includes('--yes|-y'), '12.4 Raw API: generated raw script contains --yes option');
  assert(rawApiScript.includes('--no-install'), '12.5 Raw API: generated raw script contains --no-install option');
  assert(rawApiScript.includes('--help|-h'), '12.6 Raw API: generated raw script contains --help option');
  assert(rawApiScript.includes('PORT_CONFLICT_COUNT='), '12.7 Raw API: generated raw script contains port collision detection');
  assert(rawApiScript.includes('${COMPOSE_CMD} config -q'), '12.8 Raw API: generated raw script contains docker compose config -q');
  assert(rawApiScript.includes('docker ps -a --format'), '12.9 Raw API: generated raw script contains existing container inspection');
  assert(rawApiScript.includes('${COMPOSE_CMD} pull'), '12.10 Raw API: generated raw script contains docker compose pull');
  assert(rawApiScript.includes('${COMPOSE_CMD} up -d'), '12.11 Raw API: generated raw script contains docker compose up -d');
  assert(rawApiScript.includes('State.Health'), '12.12 Raw API: generated raw script contains healthcheck inspection');
  assert(rawApiScript.includes('restarting'), '12.13 Raw API: generated raw script contains restart-loop detection');
} catch (e: unknown) {
  assert(false, 'TEST 12 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 13: "Kişisel Bulut" (Personal Cloud) Template Full Stack ──
try {
  const cloudTpl = PREDEFINED_TEMPLATES.find((t) => t.id === 'tpl-personal-cloud');
  assert(cloudTpl !== undefined, '13.1 Template: Personal Cloud template found');

  if (cloudTpl) {
    const tplNodes: ArchitectNode[] = cloudTpl.nodes.map((n) => {
      const def = MODULE_CATALOG.find((m) => m.id === n.moduleId);
      return {
        id: n.id,
        type: 'moduleNode',
        position: { x: n.x, y: n.y },
        data: {
          moduleId: n.moduleId,
          label: def?.name || n.moduleId,
          portOverrides: {},
          envOverrides: {},
          hasConflict: false,
          conflicts: [],
          selectedPlugins: [],
          advancedSettings: {},
        },
      };
    });

    const tplEdges: ArchitectEdge[] = (cloudTpl.edges || []).map((e, i) => ({
      id: `edge-${i}`,
      source: e.source,
      target: e.target,
    }));

    const { dockerCompose: cloudCompose } = generateCode(tplNodes, tplEdges);

    assert(cloudCompose.includes('immich:'), '13.2 Personal Cloud: Immich service generated');
    assert(cloudCompose.includes('postgresql:'), '13.3 Personal Cloud: PostgreSQL service generated');
    assert(cloudCompose.includes('redis:'), '13.4 Personal Cloud: Redis service generated');
    assert(cloudCompose.includes('nextcloud:'), '13.5 Personal Cloud: Nextcloud service generated');
    assert(cloudCompose.includes('duplicati:'), '13.6 Personal Cloud: Duplicati service generated');
    assert(cloudCompose.includes('depends_on:'), '13.7 Personal Cloud: depends_on block generated');
    assert(cloudCompose.includes('networks:'), '13.8 Personal Cloud: Networks configured');
    assert(cloudCompose.includes('volumes:'), '13.9 Personal Cloud: Volumes configured');
  }
} catch (e: unknown) {
  assert(false, 'TEST 13 threw error', e instanceof Error ? e.message : String(e));
}

console.log('\n====================================================');
console.log(`P3 TEST RESULTS SUMMARY: ${passed} PASSED, ${failed} FAILED`);
console.log('====================================================');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
