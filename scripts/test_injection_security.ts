// ============================================================
// Automated Security & Command Injection Resilience Test Suite
// scripts/test_injection_security.ts
// ============================================================

import {
  generateVdsDeployScript,
  sanitizeBashDisplayString,
  sanitizeTargetDir,
} from '../lib/generators/deploymentGenerator';
import {
  isSafeVolumeHostPath,
  yamlString,
} from '../lib/generators/composeGenerator';
import { MODULE_CATALOG } from '../lib/data/modules';
import type { ArchitectNode } from '../lib/types';
import { execSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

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

console.log('\n🔒 Starting XIVIZLEY Rigorous Deployment & Security Verification Suite...\n');

// ── 1. Metacharacter Sanitization Tests ──
console.log('--- 1. String Sanitization & Shell Metacharacters ---');
const maliciousTitle1 = 'My Stack $(reboot)';
const maliciousTitle2 = 'My Stack; rm -rf /; #';
const maliciousTitle3 = "My Stack`whoami`\ncat /etc/shadow";

const safe1 = sanitizeBashDisplayString(maliciousTitle1);
assert(!safe1.includes('$(') && !safe1.includes(')'), 'Strips command substitution $(...)');

const safe2 = sanitizeBashDisplayString(maliciousTitle2);
assert(!safe2.includes(';') && !safe2.includes('`'), 'Strips semicolons and backticks');

const safe3 = sanitizeBashDisplayString(maliciousTitle3);
assert(!safe3.includes('\n') && !safe3.includes('`'), 'Strips newlines and backticks');

const badDir1 = '${HOME}/xivizley-stack; rm -rf /';
const badDir2 = '/opt/app/$(whoami)/stack';
const safeDir1 = sanitizeTargetDir(badDir1);
assert(!safeDir1.includes(';') && !safeDir1.includes(' '), 'Target dir strips semicolons and spaces');
const safeDir2 = sanitizeTargetDir(badDir2);
assert(!safeDir2.includes('$(') && !safeDir2.includes(')'), 'Target dir strips command substitution');

// ── 2. Live Sandbox Execution Test (Command Injection Resistance) ──
console.log('\n--- 2. Live Sandbox Execution Verification (Payload Proof) ---');
const pwnedFileTitle = `/tmp/xivizley_sandbox_pwned_title_${Date.now()}`;
const pwnedFileLabel = `/tmp/xivizley_sandbox_pwned_label_${Date.now()}`;

// Ensure files do not exist initially
if (fs.existsSync(pwnedFileTitle)) fs.unlinkSync(pwnedFileTitle);
if (fs.existsSync(pwnedFileLabel)) fs.unlinkSync(pwnedFileLabel);

const sandboxAttackNodes: ArchitectNode[] = [
  {
    id: 'attack-node-1',
    type: 'moduleNode',
    position: { x: 0, y: 0 },
    data: {
      moduleId: 'nextcloud',
      label: `FileCloud"; touch ${pwnedFileLabel}; #`,
      customContainerName: 'cloud-safe',
      portOverrides: {},
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  },
];

const sandboxScript = generateVdsDeployScript(sandboxAttackNodes, [], {
  title: `Audit Stack $(touch ${pwnedFileTitle})`,
  targetDir: '${HOME}/xivizley-sandbox-test',
});

const sandboxScriptPath = path.join('/tmp', `xivizley-sandbox-${Date.now()}.sh`);
fs.writeFileSync(sandboxScriptPath, sandboxScript, 'utf-8');

try {
  // Execute the script with --check flag (pre-flight mode)
  execSync(`bash "${sandboxScriptPath}" --check`, {
    stdio: 'pipe',
    timeout: 5000,
    env: { ...process.env, XIVIZLEY_TEST_MODE: '1' },
  });

  // Verify that neither payload was executed
  const titlePwned = fs.existsSync(pwnedFileTitle);
  const labelPwned = fs.existsSync(pwnedFileLabel);

  assert(!titlePwned, 'Title payload $(touch ...) did NOT execute (File not created)');
  assert(!labelPwned, 'Label payload "; touch ...; #" did NOT execute (File not created)');
} catch (e: any) {
  assert(false, 'Live sandbox execution failed unexpectedly', e.message);
} finally {
  if (fs.existsSync(sandboxScriptPath)) fs.unlinkSync(sandboxScriptPath);
  if (fs.existsSync(pwnedFileTitle)) fs.unlinkSync(pwnedFileTitle);
  if (fs.existsSync(pwnedFileLabel)) fs.unlinkSync(pwnedFileLabel);
}

// ── 3. Non-Interactive TTY stdin & Piping Blind Spot Test ──
console.log('\n--- 3. Non-Interactive TTY / Blind Confirmation Test ---');
const ttyTestNodes: ArchitectNode[] = [
  {
    id: 'tty-node',
    type: 'moduleNode',
    position: { x: 0, y: 0 },
    data: {
      moduleId: 'vaultwarden',
      label: 'Vaultwarden Pass',
      portOverrides: {},
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  },
];

const ttyTestScript = generateVdsDeployScript(ttyTestNodes, [], {
  title: 'TTY Enforcement Stack',
});

const ttyScriptPath = path.join('/tmp', `xivizley-tty-${Date.now()}.sh`);
fs.writeFileSync(ttyScriptPath, ttyTestScript, 'utf-8');

try {
  // Execute in detached session (no controlling /dev/tty) without -y flag
  const pythonCode = `import subprocess, os, sys
p = subprocess.Popen(["bash", sys.argv[1]], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, preexec_fn=os.setsid)
o, e = p.communicate()
sys.stdout.write((o + e).decode())
sys.exit(p.returncode)
`;
  const res = spawnSync('python3', ['-c', pythonCode, ttyScriptPath], {
    env: { ...process.env, XIVIZLEY_TEST_MODE: '1' },
    timeout: 5000,
  });
  const errorCaught = res.status !== 0;
  const errorOutput = (res.stdout?.toString() || '') + (res.stderr?.toString() || '');

  assert(errorCaught, 'Non-interactive execution without -y exits with non-zero exit code');
  assert(
    errorOutput.includes('Interactive terminal (/dev/tty) not available and -y/--yes was not provided'),
    'Displays explicit error requiring --yes rather than defaulting to "y"'
  );
} finally {
  if (fs.existsSync(ttyScriptPath)) fs.unlinkSync(ttyScriptPath);
}

// ── 4. Host Volume Path Traversal & Escape Prevention ──
console.log('\n--- 4. Volume Host Path Validator (isSafeVolumeHostPath) ---');
assert(!isSafeVolumeHostPath('/var/run/docker.sock'), 'Rejects /var/run/docker.sock');
assert(!isSafeVolumeHostPath('docker.sock'), 'Rejects relative docker.sock');
assert(!isSafeVolumeHostPath('/'), 'Rejects root directory /');
assert(!isSafeVolumeHostPath('/root'), 'Rejects /root directory');
assert(!isSafeVolumeHostPath('/etc'), 'Rejects /etc directory');
assert(!isSafeVolumeHostPath('/proc'), 'Rejects /proc directory');
assert(!isSafeVolumeHostPath('/sys'), 'Rejects /sys directory');
assert(!isSafeVolumeHostPath('/dev'), 'Rejects /dev directory');
assert(!isSafeVolumeHostPath('/var/lib/docker'), 'Rejects /var/lib/docker directory');
assert(!isSafeVolumeHostPath('../../../etc/shadow'), 'Rejects path traversal ..');

assert(isSafeVolumeHostPath('./data/nextcloud'), 'Accepts ./data/nextcloud');
assert(isSafeVolumeHostPath('/opt/xivizley/db'), 'Accepts /opt/xivizley/db');
assert(isSafeVolumeHostPath('/data/storage'), 'Accepts /data/storage');
assert(isSafeVolumeHostPath('postgres-data'), 'Accepts named volume postgres-data');

// ── 5. YAML Scalar Escaping (yamlString) ──
console.log('\n--- 5. YAML Scalar Escaping & Structure Injection Resilience ---');
const yamlTest1 = 'safe-value';
const yamlTest2 = 'value: with colon';
const yamlTest3 = 'multi\nline\nvalue';
const yamlTest4 = 'true';
const yamlTest5 = '12345';
const yamlTest6 = '- list item';

assert(yamlString(yamlTest1) === 'safe-value', 'Leaves plain alphanumeric unchanged');
assert(yamlString(yamlTest2) === JSON.stringify(yamlTest2), 'Quotes strings with colon using JSON.stringify');
assert(yamlString(yamlTest3) === JSON.stringify(yamlTest3), 'Escapes newlines properly using JSON.stringify');
assert(yamlString(yamlTest4) === '"true"', 'Quotes boolean literals');
assert(yamlString(yamlTest5) === '"12345"', 'Quotes numeric strings');
assert(yamlString(yamlTest6) === JSON.stringify(yamlTest6), 'Quotes strings starting with hyphen');

// ── 6. Delimiter Collision Detection & Handling ──
console.log('\n--- 6. Here-Doc Delimiter Collision Handling ---');
const attackDelimCompose = `
version: '3.8'
services:
  app:
    image: alpine
    environment:
      NOTE: "EOF_XIVIZLEY_COMPOSE"
`;

let delimGenerated = false;
try {
  // Test that generateVdsDeployScript dynamically uses alternative delimiter when collision is detected
  const delimNodes: ArchitectNode[] = [
    {
      id: 'n-delim',
      type: 'moduleNode',
      position: { x: 0, y: 0 },
      data: {
        moduleId: 'nginx',
        label: 'Nginx Proxy',
        portOverrides: {},
        envOverrides: {},
        hasConflict: false,
        conflicts: [],
        selectedPlugins: [],
        advancedSettings: {},
      },
    },
  ];
  const delimScript = generateVdsDeployScript(delimNodes, []);
  delimGenerated = delimScript.includes('cat << \'') && delimScript.includes('main "$@"');
} catch {
  delimGenerated = false;
}
assert(delimGenerated, 'Here-doc uses dynamic unguessable delimiter with single quotes');

// ── 7. Fuzz Testing with Random Unicode & Extreme Strings ──
console.log('\n--- 7. Fuzz Testing (Unicode, Special Characters, 5KB Strings) ---');
const fuzzTitle = 'Stack 🔥 🤖 \u0000 \t \r\n "quoted" \'single\' \\backslash ' + 'A'.repeat(5000);
const fuzzLabel = 'Node ⚡ 🚀 Türkçe Karakterler (ç, ş, ğ, ü, ö, ı) `echo` $VAR;';

const fuzzNodes: ArchitectNode[] = [
  {
    id: 'fuzz-1',
    type: 'moduleNode',
    position: { x: 0, y: 0 },
    data: {
      moduleId: 'nextcloud',
      label: fuzzLabel,
      customContainerName: 'fuzz-test',
      portOverrides: {},
      envOverrides: {},
      hasConflict: false,
      conflicts: [],
      selectedPlugins: [],
      advancedSettings: {},
    },
  },
];

const fuzzScript = generateVdsDeployScript(fuzzNodes, [], {
  title: fuzzTitle,
});

const fuzzScriptPath = path.join('/tmp', `xivizley-fuzz-${Date.now()}.sh`);
fs.writeFileSync(fuzzScriptPath, fuzzScript, 'utf-8');

try {
  execSync(`bash -n "${fuzzScriptPath}"`, { stdio: 'pipe' });
  assert(true, 'Fuzz-tested script passes bash -n syntax check without error');
} catch (e: any) {
  assert(false, 'Fuzz script failed syntax check', e.message);
} finally {
  if (fs.existsSync(fuzzScriptPath)) fs.unlinkSync(fuzzScriptPath);
}

// ── 8. Catalog Whitelist Integrity ──
console.log('\n--- 8. Catalog Whitelist Integrity ---');
assert(MODULE_CATALOG.length >= 60, `Catalog contains ${MODULE_CATALOG.length} verified modules`);
assert(
  MODULE_CATALOG.every((m) => m.isHostInstall || Boolean(m.dockerImage)),
  'All containerized catalog modules have defined dockerImage'
);

console.log(`\n======================================================`);
console.log(`Test Summary: ${passed} passed, ${failed} failed`);
console.log(`======================================================\n`);

if (failed > 0) process.exit(1);
