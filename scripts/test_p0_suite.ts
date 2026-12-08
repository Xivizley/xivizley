// ============================================================
// XIVIZLEY — P0 Test Suite Verification
// scripts/test_p0_suite.ts
// ============================================================

import { generateCode } from '../lib/generators/composeGenerator';
import { detectConflicts } from '../lib/engines/conflictDetector';
import type { ArchitectNode, ArchitectEdge } from '../lib/types';
import { load as yamlLoad } from 'js-yaml';

interface ParsedServiceDef {
  image?: string;
  container_name?: string;
  ports?: string[];
  volumes?: string[];
  environment?: string[];
  depends_on?: string[];
  restart?: string;
  networks?: string[];
}

interface ParsedYamlCompose {
  services: Record<string, ParsedServiceDef>;
  networks?: Record<string, unknown>;
  volumes?: Record<string, unknown>;
}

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
console.log('🚀 RUNNING XIVIZLEY 2.0 P0 COMPREHENSIVE TEST SUITE');
console.log('====================================================\n');

// ── TEST 1: 0 Services ────────────────────────────────────────
try {
  const result = generateCode([]);
  const parsed = yamlLoad(result.dockerCompose) as ParsedYamlCompose | null;
  assert(parsed !== null && typeof parsed === 'object', '0 services: produces valid YAML');
  assert(result.dockerCompose.includes('services:'), '0 services: contains services block');
} catch (e: unknown) {
  assert(false, '0 services test threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 2: 1 Service (Jellyfin) ──────────────────────────────
try {
  const node: ArchitectNode = {
    id: 'jellyfin-1',
    type: 'moduleNode',
    position: { x: 100, y: 100 },
    data: {
      moduleId: 'jellyfin',
      label: 'Jellyfin Media',
      portOverrides: { 8096: 8096 },
      envOverrides: { TZ: 'Europe/Istanbul' },
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  };
  const result = generateCode([node]);
  const parsed = yamlLoad(result.dockerCompose) as ParsedYamlCompose;
  const s = parsed.services['jellyfin-media'];
  assert(s !== undefined, '1 service: produces correct service key');
  assert(s?.image === 'jellyfin/jellyfin:latest', '1 service: has correct image');
  assert(s?.ports?.includes('8096:8096/tcp') ?? false, '1 service: has correct port mapping');
} catch (e: unknown) {
  assert(false, '1 service test threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 3: 2 Connected Services (source -> target = source depends_on target)
try {
  const dbNode: ArchitectNode = {
    id: 'db-1',
    type: 'moduleNode',
    position: { x: 400, y: 100 },
    data: {
      moduleId: 'custom',
      label: 'Postgres DB',
      portOverrides: {},
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
      isCustom: true,
      customImage: 'postgres:15-alpine',
      customContainerName: 'postgres-db',
      customPorts: [{ host: 5432, container: 5432, protocol: 'tcp' }],
    },
  };

  const appNode: ArchitectNode = {
    id: 'app-1',
    type: 'moduleNode',
    position: { x: 100, y: 100 },
    data: {
      moduleId: 'nextcloud',
      label: 'Nextcloud App',
      portOverrides: { 80: 8080 },
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  };

  // App connects to DB -> App depends on DB
  const edge: ArchitectEdge = {
    id: 'edge-app-db',
    source: 'app-1',
    target: 'db-1',
  };

  const result = generateCode([appNode, dbNode], [edge]);
  const parsed = yamlLoad(result.dockerCompose) as ParsedYamlCompose;
  const appService = parsed.services['nextcloud-app'];
  const dbService = parsed.services['postgres-db'];
  assert(appService !== undefined, '2 connected services: App service generated');
  assert(dbService !== undefined, '2 connected services: DB service generated');
  assert(
    Array.isArray(appService?.depends_on) &&
    appService.depends_on.includes('postgres-db'),
    '2 connected services: App service contains depends_on postgres-db'
  );
} catch (e: unknown) {
  assert(false, '2 connected services test threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 4: Duplicate Services (Name Deduplication) ────────────
try {
  const p1: ArchitectNode = {
    id: 'pi-1',
    type: 'moduleNode',
    position: { x: 100, y: 100 },
    data: {
      moduleId: 'pi-hole',
      label: 'Pi-hole',
      portOverrides: { 80: 8053 },
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  };

  const p2: ArchitectNode = {
    id: 'pi-2',
    type: 'moduleNode',
    position: { x: 400, y: 100 },
    data: {
      moduleId: 'pi-hole',
      label: 'Pi-hole',
      portOverrides: { 80: 8054 },
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  };

  const result = generateCode([p1, p2]);
  const parsed = yamlLoad(result.dockerCompose) as ParsedYamlCompose;
  const s1 = parsed.services['pi-hole'];
  const s2 = parsed.services['pi-hole-2'];
  assert(s1 !== undefined, 'Duplicate services: First duplicate gets base name');
  assert(s2 !== undefined, 'Duplicate services: Second duplicate gets deduplicated suffix (-2)');
  assert(s1?.container_name === 'pi-hole', 'Duplicate services: First container_name matches');
  assert(s2?.container_name === 'pi-hole-2', 'Duplicate services: Second container_name matches');
} catch (e: unknown) {
  assert(false, 'Duplicate services test threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 5: Custom Container with Exact Attributes ────────────
try {
  const customNode: ArchitectNode = {
    id: 'custom-node-1',
    type: 'moduleNode',
    position: { x: 100, y: 100 },
    data: {
      moduleId: 'custom',
      label: 'My Microservice',
      portOverrides: {},
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
      isCustom: true,
      customImage: 'ghcr.io/myorg/service:v3.2.1',
      customContainerName: 'my-microservice',
      customPorts: [{ host: 9000, container: 8080, protocol: 'tcp' }],
      customVolumes: [{ hostPath: '/var/data', containerPath: '/app/data', readOnly: true }],
      customEnv: { API_KEY: 'secret#token:123', DEBUG: 'true' },
      customRestart: 'always',
      customNetworks: ['custom_backend', 'xivizley_net'],
    },
  };

  const result = generateCode([customNode]);
  const parsed = yamlLoad(result.dockerCompose) as ParsedYamlCompose;
  const s = parsed.services['my-microservice'];
  assert(s !== undefined, 'Custom container: generated with customContainerName');
  assert(s?.image === 'ghcr.io/myorg/service:v3.2.1', 'Custom container: image preserved exactly');
  assert(s?.restart === 'always', 'Custom container: restart policy preserved');
  assert(s?.ports?.includes('9000:8080/tcp') ?? false, 'Custom container: port mapping generated');
  const envHasKey = Array.isArray(s?.environment)
    ? s?.environment?.some((envStr) => envStr.startsWith('API_KEY='))
    : Boolean(s?.environment && (s.environment as Record<string, string>)['API_KEY']);
  assert(envHasKey, 'Custom container: env variable generated');
  assert(s?.networks?.includes('custom_backend') ?? false, 'Custom container: network included');
  assert(parsed.networks?.['custom_backend'] !== undefined, 'Custom container: Top-level networks declared custom_backend');
} catch (e: unknown) {
  assert(false, 'Custom container test threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 6: 10+ Services Heavy Stack ──────────────────────────
try {
  const nodes: ArchitectNode[] = [];
  const edges: ArchitectEdge[] = [];
  const moduleIds = [
    'adguard-home', 'nginx-proxy-manager', 'nextcloud', 'jellyfin',
    'vaultwarden', 'qbittorrent', 'uptime-kuma', 'heimdall',
    'portainer', 'wireguard', 'audiobookshelf', 'mealie'
  ];

  moduleIds.forEach((id, idx) => {
    nodes.push({
      id: `node-${idx}`,
      type: 'moduleNode',
      position: { x: idx * 100, y: idx * 50 },
      data: {
        moduleId: id,
        label: `Service ${idx + 1}`,
        portOverrides: {},
        envOverrides: {},
        hasConflict: false,
        conflicts: [],
        selectedPlugins: [],
        advancedSettings: {},
      },
    });

    if (idx > 0) {
      edges.push({
        id: `edge-${idx}`,
        source: `node-${idx}`,
        target: `node-${idx - 1}`,
      });
    }
  });

  const result = generateCode(nodes, edges);
  const parsed = yamlLoad(result.dockerCompose) as ParsedYamlCompose;
  const serviceKeys = Object.keys(parsed.services || {});
  assert(serviceKeys.length === 12, `10+ services: generated exactly 12 services (got ${serviceKeys.length})`);
  assert(parsed.networks !== undefined, '10+ services: top-level networks block present');
} catch (e: unknown) {
  assert(false, '10+ services test threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 7: Port Conflict Detection ───────────────────────────
try {
  const n1: ArchitectNode = {
    id: 'srv-1',
    type: 'moduleNode',
    position: { x: 0, y: 0 },
    data: {
      moduleId: 'adguard-home',
      label: 'AdGuard',
      portOverrides: { 53: 53, 80: 80 },
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  };

  const n2: ArchitectNode = {
    id: 'srv-2',
    type: 'moduleNode',
    position: { x: 200, y: 0 },
    data: {
      moduleId: 'nginx-proxy-manager',
      label: 'NPM',
      portOverrides: { 80: 80, 81: 81 },
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  };

  const conflictMap = detectConflicts([n1, n2]);
  assert(conflictMap.has(80), 'Port conflicts: Conflict detected on contested port 80');
  const port80 = conflictMap.get(80)!;
  assert(port80.conflictingNodeIds.includes('srv-1') && port80.conflictingNodeIds.includes('srv-2'), 'Port conflicts: Both nodes flagged in conflict');
  assert(port80.suggestions.length > 0, 'Port conflicts: Alternatives suggested for port 80');
  assert(!port80.suggestions.includes(80), 'Port conflicts: Suggestions do not include the conflicting port');
} catch (e: unknown) {
  assert(false, 'Port conflict test threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 8: Docker Compose Import -> Canvas -> Export Roundtrip ──
try {
  const rawYaml = `services:
  web:
    image: custom/webapp:2.0
    container_name: web-app
    restart: always
    ports:
      - "3000:3000/tcp"
    environment:
      - NODE_ENV=production
      - API_URL=http://api:4000
    depends_on:
      - api
  api:
    image: custom/api:1.0
    container_name: api
    restart: unless-stopped
    ports:
      - "4000:4000/tcp"
    depends_on:
      - redis
  redis:
    image: redis:7-alpine
    container_name: redis
    restart: unless-stopped
    ports:
      - "6379:6379/tcp"`;

  const parsed = yamlLoad(rawYaml) as ParsedYamlCompose;
  const serviceKeys = Object.keys(parsed.services);

  const importedNodes: ArchitectNode[] = [];
  const importedEdges: ArchitectEdge[] = [];

  serviceKeys.forEach((key, idx) => {
    const s = parsed.services[key];
    const ports = (s?.ports || []).map((p: string) => {
      const clean = (p.split('/')[0] || '').split(':');
      const host = parseInt(clean[0] || '0', 10);
      const container = parseInt(clean[1] || '0', 10);
      return { host, container, protocol: 'tcp' as const };
    });
    const env: Record<string, string> = {};
    (s?.environment || []).forEach((e: string) => {
      const parts = e.split('=');
      const k = parts[0] || '';
      const v = parts[1] || '';
      if (k) env[k] = v;
    });

    importedNodes.push({
      id: key,
      type: 'moduleNode',
      position: { x: idx * 250, y: 100 },
      data: {
        moduleId: 'custom',
        label: key,
        portOverrides: {},
        envOverrides: {},
        hasConflict: false,
        conflicts: [],
        selectedPlugins: [],
        advancedSettings: {},
        isCustom: true,
        customImage: s?.image,
        customContainerName: s?.container_name || key,
        customPorts: ports,
        customEnv: env,
        customRestart: s?.restart,
      },
    });

    if (s?.depends_on) {
      for (const dep of s.depends_on) {
        importedEdges.push({
          id: `edge-${key}-${dep}`,
          source: key,
          target: dep,
        });
      }
    }
  });

  const generated = generateCode(importedNodes, importedEdges);
  const reParsed = yamlLoad(generated.dockerCompose) as ParsedYamlCompose;

  assert(reParsed.services['web-app'] !== undefined, 'Import-Export: web-app service preserved');
  assert(reParsed.services['web-app']?.image === 'custom/webapp:2.0', 'Import-Export: web image preserved');
  assert(reParsed.services['web-app']?.depends_on?.includes('api') ?? false, 'Import-Export: web depends_on api preserved');
  assert(reParsed.services['api']?.depends_on?.includes('redis') ?? false, 'Import-Export: api depends_on redis preserved');
  assert(reParsed.services['redis']?.image === 'redis:7-alpine', 'Import-Export: redis image preserved');
} catch (e: unknown) {
  assert(false, 'Compose Import roundtrip threw error', e instanceof Error ? e.message : String(e));
}

console.log('\n====================================================');
console.log(`TEST RESULTS SUMMARY: ${passed} PASSED, ${failed} FAILED`);
console.log('====================================================');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
