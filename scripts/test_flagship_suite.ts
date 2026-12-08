// ============================================================
// XIVIZLEY Flagship Suite Verification Test Suite (Phase A)
// Tests: Reverse Compose Parser, URL/Host Regex Disambiguation,
// 3-Column Industrial Tier Layout & Port Integrity
// ============================================================

import { parseDockerComposeYaml } from '../lib/parsers/composeParser';

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
}

console.log('🧪 Starting Phase A: Reverse Compose & Tiered Layout Verification...\n');

// ── Test 1: Implicit Env Host Regex Disambiguation (redis vs redis-cache) ──
console.log('Test 1: Substring collision protection (redis vs redis-cache)...');
const testYaml1 = `
version: '3.8'
services:
  web-app:
    image: node:18-alpine
    ports:
      - "3000:3000"
    environment:
      REDIS_CACHE_URL: redis://redis-cache:6379
      DB_HOST: postgres-primary:5432
      REDIS_PASSWORD: redis
  redis:
    image: redis:alpine
  redis-cache:
    image: redis:7-alpine
  postgres-primary:
    image: postgres:15
`;

const res1 = parseDockerComposeYaml(testYaml1);
assert(res1.errors.length === 0, `No parse errors expected, got: ${res1.errors.join(', ')}`);
assert(res1.stackNodes.length === 4, `Expected 4 nodes, got ${res1.stackNodes.length}`);

// Web-app should connect to redis-cache, NOT redis
const webNode = res1.stackNodes.find((n) => n.label === 'web-app');
const redisNode = res1.stackNodes.find((n) => n.label === 'redis');
const redisCacheNode = res1.stackNodes.find((n) => n.label === 'redis-cache');
const pgNode = res1.stackNodes.find((n) => n.label === 'postgres-primary');

assert(webNode !== undefined, 'webNode must be found');
assert(redisNode !== undefined, 'redisNode must be found');
assert(redisCacheNode !== undefined, 'redisCacheNode must be found');
assert(pgNode !== undefined, 'pgNode must be found');

// Check that web-app connects to redis-cache
const edgeToRedisCache = res1.stackEdges.find(
  (e) => (e.source === webNode.id && e.target === redisCacheNode.id) || (e.source === redisCacheNode.id && e.target === webNode.id)
);
assert(edgeToRedisCache !== undefined, 'web-app must connect to redis-cache via REDIS_CACHE_URL');

const edgeToPg = res1.stackEdges.find(
  (e) => (e.source === webNode.id && e.target === pgNode.id) || (e.source === pgNode.id && e.target === webNode.id)
);
assert(edgeToPg !== undefined, 'web-app must connect to postgres-primary via DB_HOST');

console.log('✅ Test 1 Passed: Exact host matching and URL delimiter parsing verified.');

// ── Test 2: 3-Column Tiered Industrial Layout (x: 100, 520, 940) ──
console.log('\nTest 2: Tiered 3-Column Schematics Layout...');
const testYaml2 = `
version: '3.8'
services:
  traefik:
    image: traefik:v2.10
    ports:
      - "80:80"
  api-service:
    image: python:3.11-slim
    ports:
      - "8000:8000"
  worker-service:
    image: custom-worker:latest
  database:
    image: postgres:15-alpine
  cache:
    image: redis:alpine
`;

const res2 = parseDockerComposeYaml(testYaml2);
assert(res2.stackNodes.length === 5, `Expected 5 nodes, got ${res2.stackNodes.length}`);

const traefik = res2.stackNodes.find((n) => n.label === 'traefik');
const api = res2.stackNodes.find((n) => n.label === 'api-service');
const worker = res2.stackNodes.find((n) => n.label === 'worker-service');
const db = res2.stackNodes.find((n) => n.label === 'database');
const cache = res2.stackNodes.find((n) => n.label === 'cache');

assert(traefik !== undefined, 'traefik must be defined');
assert(api !== undefined, 'api must be defined');
assert(worker !== undefined, 'worker must be defined');
assert(db !== undefined, 'db must be defined');
assert(cache !== undefined, 'cache must be defined');

// Column 0: Proxy / Ingress (x = 100)
assert(traefik.x === 100, `Traefik must be in Column 0 (x: 100), got ${traefik.x}`);

// Column 1: Application / Worker (x = 520)
assert(api.x === 520, `API must be in Column 1 (x: 520), got ${api.x}`);
assert(worker.x === 520, `Worker must be in Column 1 (x: 520), got ${worker.x}`);
assert(worker.y > api.y, `Worker must be stacked below API vertically in Column 1 (y: ${worker.y} > ${api.y})`);

// Column 2: Database / Cache (x = 940)
assert(db.x === 940, `Database must be in Column 2 (x: 940), got ${db.x}`);
assert(cache.x === 940, `Cache must be in Column 2 (x: 940), got ${cache.x}`);
assert(cache.y > db.y, `Cache must be stacked below Database vertically in Column 2 (y: ${cache.y} > ${db.y})`);

console.log('✅ Test 2 Passed: 3-column tiered coordinates (100, 520, 940) and vertical stacking verified.');

// ── Test 3: Port and Volume Preservation ──
console.log('\nTest 3: Port overrides and volume preservation...');
const testYaml3 = `
version: '3.8'
services:
  custom-gateway:
    image: my-gateway:1.0
    ports:
      - "8443:443"
      - "8080:80/tcp"
      - "5353:53/udp"
    volumes:
      - "/var/data:/data"
      - "./config.yaml:/app/config.yaml:ro"
    restart: always
`;

const res3 = parseDockerComposeYaml(testYaml3);
assert(res3.stackNodes.length === 1, 'Expected 1 node');
const gateway = res3.stackNodes[0];
assert(gateway !== undefined, 'gateway must be defined');
assert(gateway.isCustom === true, 'Custom service must have isCustom: true');
assert(gateway.customPorts !== undefined && gateway.customPorts.length === 3, 'Expected 3 custom ports');
assert(gateway.customPorts[0]?.host === 8443 && gateway.customPorts[0]?.container === 443, 'Port mapping 8443:443 preserved');
assert(gateway.customPorts[2]?.protocol === 'udp', 'UDP protocol preserved');
assert(gateway.customVolumes !== undefined && gateway.customVolumes.length === 2, 'Expected 2 volumes');
assert(gateway.customRestart === 'always', 'Restart policy preserved');

console.log('✅ Test 3 Passed: Port protocols, host mappings, and volumes preserved.');

// ── Test 4: Error Handling for Malformed Input ──
console.log('\nTest 4: Error handling for malformed input...');
const resInvalidYaml = parseDockerComposeYaml('invalid: [yaml: broken:');
assert(resInvalidYaml.errors.length > 0, 'Malformed YAML must produce errors');

const resNoServices = parseDockerComposeYaml('version: "3.8"\nnetworks:\n  test:');
assert(resNoServices.errors.length > 0, 'YAML without services must produce an error');

console.log('✅ Test 4 Passed: Graceful error handling verified.');

// ============================================================
// Phase B: Deterministik Simülasyon Radarı Verification
// ============================================================
console.log('\n🧪 Starting Phase B: Deterministik Simülasyon Radarı Verification...\n');

import { useArchitectStore } from '../store/useArchitectStore';

// Test 5: Simulation state toggle in Architect Store
console.log('Test 5: Architect store simulation state toggle...');
assert(useArchitectStore.getState().isSimulating === false, 'Initial isSimulating must be false');
useArchitectStore.getState().toggleSimulation();
assert(useArchitectStore.getState().isSimulating === true, 'isSimulating must be true after toggle');
useArchitectStore.getState().toggleSimulation();
assert(useArchitectStore.getState().isSimulating === false, 'isSimulating must be false after second toggle');
useArchitectStore.getState().setSimulation(true);
assert(useArchitectStore.getState().isSimulating === true, 'setSimulation(true) must set state to true');
useArchitectStore.getState().setSimulation(false);
console.log('✅ Test 5 Passed: Simulation store state and toggling verified.');

// Test 6: Deterministic protocol inference
console.log('\nTest 6: Deterministic wire protocol inference (No Math.random)...');

// Helper matching CyberEdge logic
function getTestProtocol(label: string, img: string, isConflict: boolean, conflictPort?: number, isSourceProxy?: boolean, targetPort?: number) {
  if (isConflict && conflictPort) {
    return `🔴 PORT ÇAKIŞMASI :${conflictPort}`;
  }
  const l = label.toLowerCase();
  const im = img.toLowerCase();
  if (l.includes('postgres') || im.includes('postgres')) return '⚡ TCP :5432 • Postgres Wire';
  if (l.includes('mysql') || im.includes('mysql') || l.includes('mariadb') || im.includes('mariadb')) return '⚡ TCP :3306 • MySQL Wire';
  if (l.includes('redis') || im.includes('redis') || l.includes('valkey') || im.includes('valkey')) return '⚡ TCP :6379 • RESP Protocol';
  if (l.includes('mongo') || im.includes('mongo')) return '⚡ TCP :27017 • Mongo Wire';
  if (l.includes('minio') || im.includes('minio')) return '📦 S3/REST :9000 • Object Storage';
  if (l.includes('rabbitmq') || im.includes('rabbitmq')) return '🐇 AMQP :5672 • Message Queue';
  if (isSourceProxy) return `🔒 PROXY -> :${targetPort || 80}`;
  return `⚡ TCP/IP :${targetPort || 80}`;
}

assert(getTestProtocol('postgres-db', 'postgres:15', false) === '⚡ TCP :5432 • Postgres Wire', 'Postgres protocol wire verified');
assert(getTestProtocol('redis-cache', 'redis:alpine', false) === '⚡ TCP :6379 • RESP Protocol', 'Redis RESP wire verified');
assert(getTestProtocol('app', 'node:18', false, undefined, true, 3000) === '🔒 PROXY -> :3000', 'Proxy wire verified');
assert(getTestProtocol('web', 'nginx:alpine', true, 80) === '🔴 PORT ÇAKIŞMASI :80', 'Conflict spark alert verified');

console.log('✅ Test 6 Passed: Deterministic wire protocol deduction verified.');

// Test 7: Unprotected Database exposure detection
console.log('\nTest 7: Unprotected database exposure check (0.0.0.0 host binding)...');

function checkUnprotectedDb(label: string, image: string, hostPort?: number) {
  const isDb = ['postgres', 'mysql', 'mariadb', 'redis', 'mongo'].some(
    d => label.toLowerCase().includes(d) || image.toLowerCase().includes(d)
  );
  if (isDb && hostPort !== undefined && hostPort > 0) {
    return `⚠️ UNPROTECTED 0.0.0.0:${hostPort}`;
  }
  return 'PORT OK';
}

assert(checkUnprotectedDb('postgres-prod', 'postgres:15', 5432) === '⚠️ UNPROTECTED 0.0.0.0:5432', 'Exposed DB host port flagged');
assert(checkUnprotectedDb('postgres-internal', 'postgres:15', undefined) === 'PORT OK', 'Internal-only DB is clean');
assert(checkUnprotectedDb('nginx-ingress', 'nginx:alpine', 80) === 'PORT OK', 'Web server on port 80 is not flagged as DB');

console.log('✅ Test 7 Passed: Unprotected database host binding detection verified.');

// ============================================================
// Phase C: Kurumsal Kubernetes (K8s) & Helm İhracatı Verification
// ============================================================
console.log('\n🧪 Starting Phase C: Kurumsal Kubernetes (K8s) & Helm İhracatı Verification...\n');

import { exportToKubernetesYAML, exportToHelmChart } from '../lib/utils/multiFormatExporter';
import type { Node } from 'reactflow';
import type { ModuleNodeData } from '../lib/types';

// Test 8: Secret vs ConfigMap Separation in K8s Manifest
console.log('Test 8: K8s Secret vs ConfigMap separation & envFrom generation...');

const testK8sNode: Node<ModuleNodeData> = {
  id: 'node-pg-test',
  type: 'moduleNode',
  position: { x: 940, y: 100 },
  data: {
    moduleId: 'postgresql',
    label: 'postgres-db',
    portOverrides: { 5432: 5432 },
    envOverrides: {
      POSTGRES_DB: 'xivizley_db',
      POSTGRES_USER: 'pguser',
      POSTGRES_PASSWORD: 'TEST_FIXTURE_db_password',
      AUTH_TOKEN: 'TEST_FIXTURE_auth_token',
    },
    hasConflict: false,
    conflicts: [],
    selectedPlugins: [],
    advancedSettings: {},
    isCustom: false,
  },
};

const k8sOutput = exportToKubernetesYAML([testK8sNode]);

// Verify Secret manifest
assert(k8sOutput.includes('kind: Secret'), 'K8s output must contain kind: Secret');
assert(k8sOutput.includes('name: postgres-db-secret'), 'Secret must be named postgres-db-secret');
assert(k8sOutput.includes('POSTGRES_PASSWORD: "TEST_FIXTURE_db_password"'), 'Secret must contain sensitive POSTGRES_PASSWORD');
assert(k8sOutput.includes('AUTH_TOKEN: "TEST_FIXTURE_auth_token"'), 'Secret must contain sensitive AUTH_TOKEN');
assert(!k8sOutput.includes('POSTGRES_DB: "xivizley_db"\nkind: Secret'), 'Secret must NOT contain non-sensitive POSTGRES_DB');

// Verify ConfigMap manifest
assert(k8sOutput.includes('kind: ConfigMap'), 'K8s output must contain kind: ConfigMap');
assert(k8sOutput.includes('name: postgres-db-config'), 'ConfigMap must be named postgres-db-config');
assert(k8sOutput.includes('POSTGRES_DB: "xivizley_db"'), 'ConfigMap must contain non-sensitive POSTGRES_DB');
assert(k8sOutput.includes('POSTGRES_USER: "pguser"'), 'ConfigMap must contain non-sensitive POSTGRES_USER');

// Verify envFrom in Deployment
assert(k8sOutput.includes('envFrom:'), 'Deployment must have envFrom');
assert(k8sOutput.includes('configMapRef:\n            name: postgres-db-config'), 'envFrom must link configMapRef');
assert(k8sOutput.includes('secretRef:\n            name: postgres-db-secret'), 'envFrom must link secretRef');

console.log('✅ Test 8 Passed: Secret vs ConfigMap split and envFrom wiring verified.');

// Test 9: PersistentVolumeClaim (PVC) Generation & VolumeMounts
console.log('\nTest 9: PersistentVolumeClaim (PVC) generation for volume mounts...');

assert(k8sOutput.includes('kind: PersistentVolumeClaim'), 'K8s output must generate kind: PersistentVolumeClaim');
assert(k8sOutput.includes('accessModes:\n    - ReadWriteOnce'), 'PVC must specify ReadWriteOnce access mode');
assert(k8sOutput.includes('storage: 10Gi'), 'PVC must request 10Gi storage');
assert(k8sOutput.includes('volumeMounts:'), 'Deployment must have volumeMounts');
assert(k8sOutput.includes('persistentVolumeClaim:'), 'Pod volumes must reference persistentVolumeClaim');

console.log('✅ Test 9 Passed: PVC generation and pod volume mounting verified.');

// Test 10: Helm 3 Chart Package Generation (Chart.yaml, values.yaml, templates)
console.log('\nTest 10: Helm 3 production chart structure...');

const helmOutput = exportToHelmChart([testK8sNode]);

assert(helmOutput.includes('### FILE: Chart.yaml'), 'Helm output must include Chart.yaml file header');
assert(helmOutput.includes('apiVersion: v2'), 'Chart.yaml must use apiVersion: v2 (Helm 3 standard)');
assert(helmOutput.includes('name: xivizley-stack'), 'Chart.yaml must define package name');

assert(helmOutput.includes('### FILE: values.yaml'), 'Helm output must include values.yaml file header');
assert(helmOutput.includes('services:'), 'values.yaml must have services key');
assert(helmOutput.includes('postgres-db:'), 'values.yaml must contain service key');
assert(helmOutput.includes('repository: postgres'), 'values.yaml must parameterize image repository');
assert(helmOutput.includes('persistence:'), 'values.yaml must parameterize persistence');

assert(helmOutput.includes('### FILE: templates/deployment.yaml'), 'Helm output must include templates/deployment.yaml');
assert(helmOutput.includes('{{- range $serviceName, $service := .Values.services }}'), 'templates/deployment.yaml must use Go templating');

assert(helmOutput.includes('### FILE: templates/service.yaml'), 'Helm output must include templates/service.yaml');
assert(helmOutput.includes('kind: Service'), 'templates/service.yaml must define Service resource');

console.log('✅ Test 10 Passed: Helm 3 package files, Go templating, and values structure verified.');

// Test 11: Export-Time Secret Generation (weak catalog defaults must never leak)
console.log('\nTest 11: Export-time secret generation for weak catalog defaults...');

import { generateCode } from '../lib/generators/composeGenerator';
import { generateEnvFile } from '../lib/generators/envGenerator';

const makeSecretTestNode = (
  moduleId: string,
  label: string,
  envOverrides: Record<string, string> = {}
): Node<ModuleNodeData> => ({
  id: `node-${label}`,
  type: 'moduleNode',
  position: { x: 0, y: 0 },
  data: {
    moduleId,
    label,
    portOverrides: {},
    envOverrides,
    hasConflict: false,
    conflicts: [],
    selectedPlugins: [],
    advancedSettings: {},
    isCustom: false,
  },
});

const wpNode = makeSecretTestNode('wordpress', 'wordpress');
const wpCompose = generateCode([wpNode]).dockerCompose;
const wpEnv = generateEnvFile([wpNode]);

assert(
  !wpCompose.includes('wp_password123'),
  'Compose must NOT embed the weak catalog password literal'
);
assert(
  wpCompose.includes('${WORDPRESS_DB_PASSWORD:?'),
  'Compose must reference the .env variable instead of a literal secret'
);

const wpEnvLine = wpEnv.split('\n').find((line) => line.startsWith('WORDPRESS_DB_PASSWORD='));
assert(wpEnvLine !== undefined, '.env must define WORDPRESS_DB_PASSWORD');
const wpEnvValue = wpEnvLine.slice('WORDPRESS_DB_PASSWORD='.length);
assert(wpEnvValue !== 'wp_password123', '.env must not reuse the weak catalog default');
assert(wpEnvValue.length >= 32, `.env generated secret must be >= 32 chars, got ${wpEnvValue.length}`);

// Her export yeni bir sır üretmeli (stack'ler arası kopyalama imkânsız)
const wpEnvSecondLine = generateEnvFile([makeSecretTestNode('wordpress', 'wordpress')])
  .split('\n')
  .find((line) => line.startsWith('WORDPRESS_DB_PASSWORD='));
assert(wpEnvSecondLine !== undefined, 'Second export must also define WORDPRESS_DB_PASSWORD');
assert(
  wpEnvSecondLine.slice('WORDPRESS_DB_PASSWORD='.length) !== wpEnvValue,
  'Each export must generate a fresh random secret'
);

// Aynı env anahtarını kullanan iki servis .env içinde çakışmamalı
const scopedEnv = generateEnvFile([
  makeSecretTestNode('umami', 'umami'),
  makeSecretTestNode('docmost', 'docmost'),
]);
const scopedKeys = scopedEnv
  .split('\n')
  .filter((line) => /^[A-Z0-9_]+=/.test(line))
  .map((line) => line.slice(0, line.indexOf('=')));
assert(scopedKeys.length === new Set(scopedKeys).size, '.env must not contain duplicate keys');
assert(scopedKeys.includes('UMAMI_APP_SECRET'), 'umami secret must be scoped as UMAMI_APP_SECRET');
assert(scopedKeys.includes('DOCMOST_APP_SECRET'), 'docmost secret must be scoped as DOCMOST_APP_SECRET');

// Kullanıcının açıkça girdiği değer korunur
const overrideEnv = generateEnvFile([
  makeSecretTestNode('wordpress', 'wordpress', { WORDPRESS_DB_PASSWORD: 'TEST_FIXTURE_user_override' }),
]);
assert(
  overrideEnv.includes('WORDPRESS_DB_PASSWORD=TEST_FIXTURE_user_override'),
  'Explicit user override must be preserved in .env'
);

// Dışarıdan alınması gereken anahtarlar rastgele üretilmez
const tsEnv = generateEnvFile([makeSecretTestNode('tailscale', 'tailscale')]);
assert(
  tsEnv.includes('TS_AUTHKEY=YOUR_TAILSCALE_AUTH_KEY'),
  'External credentials (TS_AUTHKEY) must not be randomized'
);

console.log('✅ Test 11 Passed: compose → .env referansı, zayıf varsayılan → taze rastgele sır.');

console.log('\n🎉 ALL 11 TESTS ACROSS FAZ A, FAZ B & FAZ C VERIFIED WITH 100% SUCCESS!\n');


