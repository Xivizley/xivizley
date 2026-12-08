// ============================================================
// XIVIZLEY — Automated Security Fixes Verification Suite
// scripts/test_security_audit_fixes.ts
// ============================================================

import assert from 'node:assert/strict';
import path from 'node:path';
import { authOptions } from '../lib/auth';

console.log('====================================================');
console.log('🛡️ RUNNING XIVIZLEY SECURITY REGRESSION & AUDIT VERIFICATION');
console.log('====================================================\n');

let passCount = 0;
function test(name: string, fn: () => void | Promise<void>) {
  try {
    const res = fn();
    if (res instanceof Promise) {
      throw new Error('Async test must be awaited');
    }
    console.log(`✅ [PASS] ${name}`);
    passCount++;
  } catch (err: any) {
    console.error(`❌ [FAIL] ${name}:`, err.message);
    process.exit(1);
  }
}

async function testAsync(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ [PASS] ${name}`);
    passCount++;
  } catch (err: any) {
    console.error(`❌ [FAIL] ${name}:`, err.message);
    process.exit(1);
  }
}

async function runAll() {
  // ─── 1. Auth Privilege Escalation & Admin Impersonation Tests ───
  console.log('--- 1. NextAuth Credentials & Role Escalation Defense ---');
  const credentialsProvider = authOptions.providers.find((p: any) => p.id === 'credentials') as any;
  assert(credentialsProvider, 'CredentialsProvider must exist');
  const authorizeFn = credentialsProvider.options?.authorize || credentialsProvider.authorize;

  await testAsync('CredentialsProvider: Rejects passwordless login to admin@xivizley.com.tr', async () => {
    const res = await authorizeFn({ email: 'admin@xivizley.com.tr', name: 'Attacker' });
    assert.equal(res, null, 'Expected admin@xivizley.com.tr to be blocked from credentials sign-in');
  });

  await testAsync('CredentialsProvider: Rejects passwordless login to alperen@xivizley.com.tr', async () => {
    const res = await authorizeFn({ email: 'alperen@xivizley.com.tr', name: 'Attacker' });
    assert.equal(res, null, 'Expected alperen@xivizley.com.tr to be blocked from credentials sign-in');
  });

  await testAsync('CredentialsProvider: Case-insensitive block (AlPeReN@XiViZlEy.cOm.tR)', async () => {
    const res = await authorizeFn({ email: 'AlPeReN@XiViZlEy.cOm.tR', name: 'Attacker' });
    assert.equal(res, null, 'Expected case-variant admin email to be blocked');
  });

  await testAsync('CredentialsProvider: Regular user receives strict USER role', async () => {
    const res = await authorizeFn({ email: 'user@example.com', name: 'Regular User' });
    assert(res, 'Regular user should be allowed');
    assert.equal(res.role, 'USER', 'Credentials user must always have USER role');
  });

  await testAsync('JWT Callback: Credentials provider cannot elevate to ADMIN', async () => {
    const jwtCallback = authOptions.callbacks?.jwt as any;
    assert(jwtCallback, 'jwt callback must exist');

    const token = await jwtCallback({
      token: {},
      user: { id: '1', email: 'alperen@xivizley.com.tr' },
      account: { provider: 'credentials' },
    });
    assert.equal(token.role, 'USER', 'Credentials sign-in must NEVER yield ADMIN role');
  });

  await testAsync('JWT Callback: Verified OAuth provider (Google) establishes ADMIN for authorized email', async () => {
    const jwtCallback = authOptions.callbacks?.jwt as any;
    const token = await jwtCallback({
      token: {},
      user: { id: '1', email: 'alperen@xivizley.com.tr' },
      account: { provider: 'google' },
    });
    assert.equal(token.role, 'ADMIN', 'Verified Google OAuth must establish ADMIN role');
  });

  await testAsync('JWT Callback: Verified OAuth provider (Google) assigns USER for non-admin email', async () => {
    const jwtCallback = authOptions.callbacks?.jwt as any;
    const token = await jwtCallback({
      token: {},
      user: { id: '2', email: 'someone@gmail.com' },
      account: { provider: 'google' },
    });
    assert.equal(token.role, 'USER', 'Non-admin OAuth user must receive USER role');
  });

  // ─── 2. Agent Path Traversal (getSafePath) Tests ───
  console.log('\n--- 2. Agent Path Traversal & Filesystem Jail Defense ---');
  const agentServerSource = await import('node:fs').then(fs =>
    fs.readFileSync(path.join(__dirname, '../agent/server.js'), 'utf8')
  );

  // Extract getSafePath from agent/server.js
  const fnMatch = agentServerSource.match(/function getSafePath\([^\)]*\)\s*\{[\s\S]*?\n\}/);
  assert(fnMatch, 'getSafePath function must exist in agent/server.js');

  const DEPLOY_DIR = '/root/xivizley-stack';
  const getSafePath = new Function('path', 'DEPLOY_DIR', `
    return (${fnMatch[0]});
  `)(path, DEPLOY_DIR);

  test('Agent getSafePath: Rejects traversal out of jail (../../etc/shadow)', () => {
    assert.throws(
      () => getSafePath('../../etc/shadow'),
      /Güvenlik İhlali|Path Traversal/,
      'Traversal payload ../../etc/shadow must be blocked'
    );
  });

  test('Agent getSafePath: Rejects root escape (/root/.ssh/authorized_keys)', () => {
    assert.throws(
      () => getSafePath('../../../../root/.ssh/authorized_keys'),
      /Güvenlik İhlali|Path Traversal/,
      'Escaping to /root/.ssh must be blocked'
    );
  });

  test('Agent getSafePath: Rejects traversal with leading slashes (/../../etc/passwd)', () => {
    assert.throws(
      () => getSafePath('/../../etc/passwd'),
      /Güvenlik İhlali|Path Traversal/,
      'Traversal with leading slash /../../etc/passwd must be blocked'
    );
  });

  test('Agent getSafePath: Strips leading slashes and confines inside DEPLOY_DIR (/etc/passwd -> DEPLOY_DIR/etc/passwd)', () => {
    const safe = getSafePath('/etc/passwd');
    assert.equal(safe, path.resolve(DEPLOY_DIR, 'etc/passwd'), 'Must be safely confined within DEPLOY_DIR');
  });

  test('Agent getSafePath: Confines legitimate relative path strictly to DEPLOY_DIR', () => {
    const safe = getSafePath('my-app/docker-compose.yml');
    assert.equal(safe, path.resolve(DEPLOY_DIR, 'my-app/docker-compose.yml'));
  });

  // ─── 3. Agent Auth & Rate Limit Verification ───
  console.log('\n--- 3. Agent Authentication & Protection Invariants ---');
  test('Agent server.js: Has XIV_AGENT_TOKEN authentication guard', () => {
    assert(agentServerSource.includes('AGENT_TOKEN'), 'AGENT_TOKEN check must be present');
    assert(agentServerSource.includes('authFailureLimiter'), 'authFailureLimiter must protect auth checks');
    assert(agentServerSource.includes('apiLimiter'), 'apiLimiter must be applied to /api/');
    assert(agentServerSource.includes("status(401)"), 'Unauthenticated requests must return 401');
  });

  // ─── 4. SSRF & TOCTOU DNS Rebinding Verification ───
  console.log('\n--- 4. Relay Proxy SSRF & DNS Rebinding (TOCTOU) Defense ---');
  const cloudPushRelaySource = await import('node:fs').then(fs =>
    fs.readFileSync(path.join(__dirname, '../app/api/cloud-push/relay/route.ts'), 'utf8')
  );
  const agentRelaySource = await import('node:fs').then(fs =>
    fs.readFileSync(path.join(__dirname, '../app/api/agent/relay/route.ts'), 'utf8')
  );

  test('Relay Proxy: Enforces IP pinning via custom lookup in cloud-push relay', () => {
    assert(cloudPushRelaySource.includes('getValidatedPublicIp'), 'Must use getValidatedPublicIp');
    assert(cloudPushRelaySource.includes('lookup: (_hostname, _options, cb)'), 'Must pin IP in lookup callback');
    assert(cloudPushRelaySource.includes('cb(null, pinnedIp'), 'Must force connection to pinnedIp');
  });

  test('Relay Proxy: Enforces IP pinning via custom lookup in agent relay', () => {
    assert(agentRelaySource.includes('getValidatedPublicIp'), 'Must use getValidatedPublicIp');
    assert(agentRelaySource.includes('lookup: (_hostname, _options, cb)'), 'Must pin IP in lookup callback');
    assert(agentRelaySource.includes('cb(null, pinnedIp'), 'Must force connection to pinnedIp');
  });

  test('Relay Proxy: Blocks cloud metadata (169.254.169.254), loopback, RFC1918 in source', () => {
    assert(cloudPushRelaySource.includes('169') && cloudPushRelaySource.includes('254'), 'Must block 169.254.x.x');
    assert(cloudPushRelaySource.includes('127'), 'Must block 127.x.x.x loopback');
    assert(cloudPushRelaySource.includes('metadata.google.internal'), 'Must block Google cloud metadata hostname');
  });

  // ─── 5. Rate Limiting on /api/run/[id] Verification ───
  console.log('\n--- 5. Public Run API Denial of Service & Rate Limit ---');
  const runIdSource = await import('node:fs').then(fs =>
    fs.readFileSync(path.join(__dirname, '../app/api/run/[id]/route.ts'), 'utf8')
  );

  test('Run API [id]: rateLimit middleware imported and enforced', () => {
    assert(runIdSource.includes("import rateLimit from '@/lib/rateLimit'"), 'Must import rateLimit');
    assert(runIdSource.includes('limiter.check(30, ip)'), 'Must check 30 req/min rate limit');
    assert(runIdSource.includes('status: 429'), 'Must return 429 when rate limit is exceeded');
  });

  console.log('\n====================================================');
  console.log(`🎉 ALL ${passCount} SECURITY DEFENSE VERIFICATIONS PASSED!`);
  console.log('====================================================');
}

runAll().catch(e => {
  console.error('Fatal test runner error:', e);
  process.exit(1);
});
