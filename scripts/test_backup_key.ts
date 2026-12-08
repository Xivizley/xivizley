// ============================================================
// Automated Test Suite: Backup / Disaster-Recovery Generator
// scripts/test_backup_key.ts
// ============================================================

import {
  BACKUP_PASSWORD_PLACEHOLDER,
  generateBackupPassword,
  generateBackupSuite,
} from '../lib/generators/backupGenerator';

let failures = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failures++;
  }
}

const nodes: never[] = [];
const key = generateBackupPassword();
const withKey = generateBackupSuite(nodes, { enableEncryption: true, encryptionPassword: key });
const withoutKey = generateBackupSuite(nodes, { enableEncryption: true });
const encryptionOff = generateBackupSuite(nodes, {});

console.log('--- 1. Random passphrase generation ---');
assert(/^xiv-[0-9a-f]{24}$/.test(key), 'Generated passphrase matches xiv-<24 hex chars>');
assert(generateBackupPassword() !== generateBackupPassword(), 'Two generated passphrases never collide');

console.log('\n--- 2. Passphrase wiring ---');
assert(withKey.backupScript.includes(key), 'Backup script embeds the supplied passphrase');
assert(withKey.restoreScript.includes(key), 'Restore script embeds the supplied passphrase');

console.log('\n--- 3. No well-known default key ---');
assert(
  !withKey.backupScript.includes('CHANGE_THIS_BACKUP_KEY_2026'),
  'Legacy default key is gone from generated scripts'
);
assert(
  !withoutKey.backupScript.includes('CHANGE_THIS_BACKUP_KEY_2026'),
  'Legacy default key never appears when no passphrase is supplied'
);
assert(
  withoutKey.backupScript.includes(BACKUP_PASSWORD_PLACEHOLDER),
  'Missing passphrase falls back to the loud placeholder'
);
assert(
  withoutKey.restoreScript.includes('exit 1'),
  'Generated restore script aborts instead of decrypting with the placeholder'
);
assert(
  withKey.backupScript.includes('xiv-') && !withKey.backupScript.includes(`pass:"${BACKUP_PASSWORD_PLACEHOLDER}"`),
  'Real passphrase never ships the placeholder to openssl'
);

console.log('\n--- 4. Encryption stays opt-in ---');
assert(
  !encryptionOff.backupScript.includes('openssl enc -aes-256-cbc'),
  'Backup script skips openssl when encryption is disabled'
);
assert(
  !encryptionOff.restoreScript.includes('openssl enc -d'),
  'Restore script skips decryption when encryption is disabled'
);

console.log('\n========================================');
if (failures === 0) {
  console.log('✅ ALL TESTS PASSED (Backup key safety)');
  process.exit(0);
} else {
  console.error(`❌ ${failures} TEST(S) FAILED`);
  process.exit(1);
}
