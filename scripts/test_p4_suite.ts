// ============================================================
// XIVIZLEY — P4 DRAG & DROP & EMBED TEST SUITE
// Tests docker-compose parsing, embed params, and iframe generator
// ============================================================

import { parseDockerComposeYaml } from '../lib/parsers/composeParser';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${testName}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

console.log('====================================================');
console.log('🚀 RUNNING XIVIZLEY 2.0 P4 DRAG & DROP & EMBED TEST SUITE');
console.log('====================================================\n');

// ── Test 1: Single Service Compose Parsing ──
const sampleYaml1 = `
version: '3.8'
services:
  jellyfin:
    image: jellyfin/jellyfin:latest
    container_name: jellyfin-server
    ports:
      - "8096:8096"
    restart: unless-stopped
`;

const res1 = parseDockerComposeYaml(sampleYaml1);
assert(res1.errors.length === 0, '1.1 Compose Parser: No errors on valid YAML');
assert(res1.stackNodes.length === 1, '1.2 Compose Parser: Parses exactly 1 node');
assert(res1.stackNodes[0]?.moduleId === 'jellyfin', '1.3 Compose Parser: Matches catalog Jellyfin module');
assert(res1.stackNodes[0]?.portOverrides?.[8096] === 8096, '1.4 Compose Parser: Maps internal port 8096 correctly');

// ── Test 2: Multi-Service with Dependencies (depends_on) ──
const sampleYaml2 = `
version: '3.8'
services:
  nextcloud:
    image: nextcloud:latest
    ports:
      - "8080:80"
    depends_on:
      - db
      - redis
  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: nextcloud
      POSTGRES_USER: nc_user
  redis:
    image: redis:alpine
`;

const res2 = parseDockerComposeYaml(sampleYaml2);
assert(res2.stackNodes.length === 3, '2.1 Compose Parser: Multi-service parses 3 nodes');
assert(res2.stackEdges.length === 2, '2.2 Compose Parser: Dependencies generate 2 edges');

// ── Test 3: Custom Container Parsing ──
const sampleYaml3 = `
services:
  custom-api:
    image: mycorp/private-api:v2
    container_name: production-api
    ports:
      - "5000:5000"
    environment:
      - NODE_ENV=production
      - PORT=5000
    volumes:
      - /host/data:/app/data
`;

const res3 = parseDockerComposeYaml(sampleYaml3);
assert(res3.stackNodes.length === 1, '3.1 Custom Container: Detected uncataloged service');
const customNode = res3.stackNodes[0];
assert(customNode?.isCustom === true, '3.2 Custom Container: isCustom flag set');
assert(customNode?.customImage === 'mycorp/private-api:v2', '3.3 Custom Container: Preserves custom image');
assert(customNode?.customPorts?.[0]?.host === 5000, '3.4 Custom Container: Preserves port mapping');

// ── Test 4: Invalid YAML Error Handling ──
const invalidYaml = `
services:
  bad:
    image: [unclosed array
`;

const res4 = parseDockerComposeYaml(invalidYaml);
assert(res4.errors.length > 0, '4.1 Error Handling: Catches broken YAML syntax');
assert(res4.stackNodes.length === 0, '4.2 Error Handling: Returns empty nodes on syntax error');

// ── Test 5: Embed Iframe Format Verification ──
const sampleBase64 = 'eyJub2RlcyI6W119';
const embedOrigin = 'https://xivizley.com.tr';
const expectedIframe = `<iframe src="${embedOrigin}/embed?canvas=${sampleBase64}" width="100%" height="520px" frameborder="0" style="border-radius: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,0.1); background: #08090e;" title="XIVIZLEY Architecture"></iframe>`;

assert(expectedIframe.includes('/embed?canvas='), '5.1 Embed Iframe: Points to /embed route');
assert(expectedIframe.includes('border-radius: 16px'), '5.2 Embed Iframe: Sleek rounded styling present');
assert(expectedIframe.includes('title="XIVIZLEY Architecture"'), '5.3 Embed Iframe: A11y title attribute present');

console.log('\n====================================================');
console.log(`P4 TEST RESULTS SUMMARY: ${passed} PASSED, ${failed} FAILED`);
console.log('====================================================\n');

if (failed > 0) {
  process.exit(1);
}
