import assert from 'node:assert';
import { parseDockerComposeYaml } from '../lib/parsers/composeParser';

console.log('🧪 Starting Universal Reverse Engineering Test Suite...\n');

// ── Test 1: Multi-Container Docker Run Commands ──────────────────────────────
console.log('Test 1: Parsing chained multi-container "docker run" CLI commands...');
const dockerRunScript = `
docker run -d --name nextcloud -p 8080:80 -v nextcloud_data:/var/www/html -e REDIS_HOST=redis-cache -e DB_HOST=postgres-db --restart unless-stopped nextcloud:latest
docker run -d --name redis-cache -p 6379:6379 redis:alpine
docker run -d --name postgres-db -p 5432:5432 -e POSTGRES_PASSWORD=securepass -v pg_data:/var/lib/postgresql/data postgres:16-alpine
`;

const resRun = parseDockerComposeYaml(dockerRunScript);
assert.strictEqual(resRun.errors.length, 0, 'No errors should occur when parsing docker run');
assert.strictEqual(resRun.detectedFormat, 'docker-run', 'Detected format must be docker-run');
assert.strictEqual(resRun.detectedServicesCount, 3, 'Must detect exactly 3 services');
assert.ok(resRun.stackNodes.some((n) => n.label === 'nextcloud'), 'Nextcloud node must exist');
assert.ok(resRun.stackNodes.some((n) => n.label === 'redis-cache'), 'Redis node must exist');
assert.ok(resRun.stackNodes.some((n) => n.label === 'postgres-db'), 'Postgres node must exist');
assert.ok(resRun.stackEdges.length >= 2, 'Implicit dependencies (REDIS_HOST, DB_HOST) must create edges');
console.log('✅ Test 1 Passed: Docker Run commands successfully parsed into canvas nodes & edges.\n');

// ── Test 2: Bash Script with Heredoc Compose ──────────────────────────────────
console.log('Test 2: Parsing bash script containing embedded YAML heredoc...');
const bashHeredocScript = `
#!/bin/bash
set -e

mkdir -p /opt/app && cd /opt/app

cat << 'EOF' > docker-compose.yml
version: '3.8'
services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
  api:
    image: node:20-alpine
    ports:
      - "3000:3000"
    environment:
      API_PORT: \${PORT:-3000}
      CACHE_HOST: redis
  redis:
    image: redis:7-alpine
EOF

docker compose up -d
`;

const resBash = parseDockerComposeYaml(bashHeredocScript);
assert.strictEqual(resBash.errors.length, 0, 'No errors should occur');
assert.strictEqual(resBash.detectedFormat, 'bash-script', 'Detected format must be bash-script');
assert.strictEqual(resBash.detectedServicesCount, 3, 'Must detect 3 services from heredoc');
console.log('✅ Test 2 Passed: Bash script heredoc extraction verified.\n');

// ── Test 3: Traefik Ingress Router & Label Reverse Engineering ────────────────
console.log('Test 3: Reverse engineering Traefik Ingress Router labels...');
const traefikYaml = `
version: '3.8'
services:
  traefik:
    image: traefik:v2.10
    ports:
      - "80:80"
      - "443:443"
  whoami:
    image: traefik/whoami
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.whoami.rule=Host(\`whoami.local\`)"
`;

const resTraefik = parseDockerComposeYaml(traefikYaml);
assert.strictEqual(resTraefik.errors.length, 0);
assert.strictEqual(resTraefik.detectedServicesCount, 2);
assert.strictEqual(resTraefik.ingressRoutesCount, 1, 'Must detect 1 ingress router route');
assert.strictEqual(resTraefik.stackEdges.length, 1, 'Must connect Traefik -> whoami');
console.log('✅ Test 3 Passed: Ingress routing edges automatically detected and linked.\n');

// ── Test 4: Gluetun VPN Tunnel (network_mode: service:gluetun) ────────────────
console.log('Test 4: Reverse engineering Gluetun VPN tunnel routing...');
const vpnYaml = `
version: '3.8'
services:
  gluetun:
    image: qmcgaw/gluetun
    ports:
      - "8080:8080"
  qbittorrent:
    image: linuxserver/qbittorrent
    network_mode: "service:gluetun"
`;

const resVpn = parseDockerComposeYaml(vpnYaml);
assert.strictEqual(resVpn.errors.length, 0);
assert.strictEqual(resVpn.detectedServicesCount, 2);
assert.strictEqual(resVpn.vpnTunnelsCount, 1, 'Must detect 1 VPN tunnel routing');
assert.strictEqual(resVpn.stackEdges.length, 1, 'Must connect Gluetun -> qbittorrent');
console.log('✅ Test 4 Passed: VPN tunnel routing edge verified.\n');

// ── Test 5: Host Port Collision Detection ────────────────────────────────────
console.log('Test 5: Detecting host port collisions across services...');
const conflictYaml = `
version: '3.8'
services:
  web1:
    image: nginx:alpine
    ports:
      - "80:80"
  web2:
    image: apache2:alpine
    ports:
      - "80:8080"
`;

const resConflict = parseDockerComposeYaml(conflictYaml);
assert.strictEqual(resConflict.errors.length, 0);
assert.strictEqual(resConflict.portConflicts?.length, 1, 'Must detect 1 port conflict on host port 80');
assert.strictEqual(resConflict.portConflicts?.[0]?.port, 80);
assert.deepStrictEqual(resConflict.portConflicts?.[0]?.services, ['web1', 'web2']);
console.log('✅ Test 5 Passed: Port collision detection verified.\n');

console.log('🎉 ALL 5 UNIVERSAL REVERSE ENGINEERING TESTS PASSED WITH 100% SUCCESS!');
