// ============================================================
// Automated Test Suite: Benchmark & Press Kit Data Integrity
// scripts/test_benchmark_press.ts
// ============================================================

import { VERIFIED_BENCHMARK_DATA } from '../lib/data/benchmark';
import { PRESS_KIT } from '../lib/data/press';

let failures = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failures++;
  }
}

console.log('--- 1. Testing VERIFIED_BENCHMARK_DATA ---');
assert(Boolean(VERIFIED_BENCHMARK_DATA.testEnvironment.ipAddress), 'IP environment field is defined');
assert(VERIFIED_BENCHMARK_DATA.metrics.cpuSysbenchEventsPerSec > 1500, 'CPU throughput is realistic and non-zero (> 1500 evt/s)');
assert(VERIFIED_BENCHMARK_DATA.metrics.diskTotal4kIops > 10000, '4K Total IOPS is realistic (> 10000 IOPS)');
assert(VERIFIED_BENCHMARK_DATA.metrics.diskSeqReadMBs > 500, 'Seq read is realistic (> 500 MB/s)');
assert(VERIFIED_BENCHMARK_DATA.metrics.diskSeqWriteMBs > 500, 'Seq write is realistic (> 500 MB/s)');
assert(VERIFIED_BENCHMARK_DATA.metrics.networkAvgLatencyMs < 10, 'Network latency is sub-10ms (< 10ms)');
assert(VERIFIED_BENCHMARK_DATA.rawLogs.sysbenchOutput.includes('sysbench 1.0.20'), 'Raw sysbench log contains real header');
assert(VERIFIED_BENCHMARK_DATA.rawLogs.fioRandRwOutput.includes('fio-3.36'), 'Raw fio log contains real header');

console.log('\n--- 2. Testing PRESS_KIT ---');
assert(PRESS_KIT.founder.name === 'Alperen Celal Hoşça', 'Founder name is Alperen Celal Hoşça');
assert(PRESS_KIT.founder.title.includes('Lise 9. Sınıf Öğrencisi'), 'Founder title includes Lise 9. Sınıf Öğrencisi');
assert(PRESS_KIT.founder.affiliation.includes('TÜBİTAK 2204-A'), 'Affiliation includes TÜBİTAK 2204-A');

const emails = PRESS_KIT.contacts.map((c) => c.email);
assert(emails.includes('alperen@xivizley.com.tr'), 'Contacts includes alperen@xivizley.com.tr');
assert(emails.includes('destek@xivizley.com.tr'), 'Contacts includes destek@xivizley.com.tr');

assert(PRESS_KIT.openSourceCli.quickCommand === 'npx xivizley', 'CLI command is npx xivizley');
assert(PRESS_KIT.openSourceCli.repoUrl.includes('xivizley-cli'), 'CLI repo points to xivizley-cli');

console.log('\n--- 3. Testing Zero False Claims (Truthfulness) ---');
const pressJson = JSON.stringify(PRESS_KIT);
const benchJson = JSON.stringify(VERIFIED_BENCHMARK_DATA);
assert(!pressJson.includes('Sıfır Telemetri') && !pressJson.includes('Zero Telemetry'), 'Press kit has no false Zero Telemetry claims');
assert(!benchJson.includes('Sıfır Telemetri') && !benchJson.includes('Zero Telemetry'), 'Benchmark dataset has no false Zero Telemetry claims');
// The English surface must never render the Turkish fallback label.
assert(
  !VERIFIED_BENCHMARK_DATA.testEnvironment.ipAddressEn.includes('Yayınlanmadı'),
  'English benchmark IP label does not leak the Turkish fallback'
);
assert(!pressJson.includes('Resmi Altyapı Ortağı'), 'Press kit does NOT falsely claim official partner status');
assert(!benchJson.includes('Resmi Altyapı Ortağı'), 'Benchmark dataset does NOT falsely claim official partner status');

console.log('\n========================================');
if (failures === 0) {
  console.log('✅ ALL TESTS PASSED (100% Data Integrity)');
  process.exit(0);
} else {
  console.error(`❌ ${failures} TEST(S) FAILED`);
  process.exit(1);
}
