// ============================================================
// XIVIZLEY — P5 Pulse Canvas Telemetry Integration Test Suite
// scripts/test_p5_pulse_suite.ts
// ============================================================

import { usePulseStore } from '../store/usePulseStore';
import { GET } from '../app/api/pulse/telemetry/route';

async function runTests() {
  console.log('====================================================');
  console.log('🚀 RUNNING XIVIZLEY 2.4 P5 PULSE TELEMETRY TEST SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  function assert(desc: string, condition: boolean, detail?: string) {
    total++;
    if (condition) {
      passed++;
      console.log(`✅ [PASS] ${desc}`);
    } else {
      console.error(`❌ [FAIL] ${desc} -> ${detail || 'Koşul sağlanamadı'}`);
    }
  }

  // ─── 1. API Route Proxy Test ────────────────────────────────
  try {
    const res = await GET();
    assert('1.1 Proxy Route: Returns valid Response object', !!res);
    assert('1.2 Proxy Route: HTTP status 200 OK', res.status === 200);

    const data = await res.json();
    assert('1.3 Proxy Route: Payload ok flag is true', data.ok === true);
    assert('1.4 Proxy Route: Contains summary object', !!data.summary);
    assert('1.5 Proxy Route: Summary has 4 monitors', data.summary.totalCount >= 4);
    assert('1.6 Proxy Route: Monitors array exists', Array.isArray(data.monitors) && data.monitors.length >= 4);

    const hasMinecraft = data.monitors.some((m: any) => m.id === 'mon-minecraft' || m.name?.toLowerCase().includes('minecraft'));
    assert('1.7 Proxy Route: Has Minecraft PaperMC monitor', hasMinecraft);

    const hasOdeaweb = data.monitors.some((m: any) => m.id === 'mon-sunucu-a' || m.name?.includes('Sunucu A'));
    assert('1.8 Proxy Route: Has Sunucu A (Odeaweb) monitor', hasOdeaweb);
  } catch (err: any) {
    assert('1.X Proxy Route Failed with exception', false, err.message);
  }

  // ─── 2. Zustand usePulseStore Matching Tests ────────────────
  try {
    const store = usePulseStore.getState();

    // Telemetriyi manuel besle (seed)
    usePulseStore.setState({
      telemetry: {
        ok: true,
        timestamp: new Date().toISOString(),
        summary: { upCount: 4, downCount: 0, totalCount: 4, uptimePercentage: 100, avgLatencyMs: 28 },
        monitors: [
          { id: 'mon-minecraft', name: '🎮 Minecraft PaperMC (Sunucu B)', target: 'play.xivizley.com.tr:25565', type: 'tcp', status: 'up', latencyMs: 18, uptime: 99.95 },
          { id: 'mon-xivizley', name: '🌐 XIVIZLEY Ana Platform', target: 'https://xivizley.com.tr', type: 'http', status: 'up', latencyMs: 42, uptime: 100 },
          { id: 'mon-sunucu-a', name: '⚡ Sunucu A (Odeaweb Test VDS)', target: 'vds-a.xivizley.com.tr:80', type: 'tcp', status: 'up', latencyMs: 14, uptime: 99.8 },
          { id: 'mon-sso', name: '🔐 XIVIZLEY SSO & Suite', target: 'https://suite.xivizley.com.tr', type: 'http', status: 'up', latencyMs: 38, uptime: 99.9 },
        ],
      },
      isLiveConnected: true,
    });

    const getMonitor = usePulseStore.getState().getMonitorForNode;

    // Test Minecraft Node Match
    const mcMatch = getMonitor('Minecraft PaperMC', 'minecraft-server');
    assert('2.1 Store Match: Correctly maps Minecraft node to mon-minecraft', mcMatch?.id === 'mon-minecraft');
    assert('2.2 Store Match: Minecraft status is up with 18ms', mcMatch?.status === 'up' && mcMatch?.latencyMs === 18);

    // Test Paper Keyword Match
    const paperMatch = getMonitor('Paper Server', 'custom-paper');
    assert('2.3 Store Match: Correctly maps Paper keyword to mon-minecraft', paperMatch?.id === 'mon-minecraft');

    // Test Jellyfin / CasaOS Match to Sunucu A
    const jellyMatch = getMonitor('Jellyfin 4K Media', 'jellyfin');
    assert('2.4 Store Match: Correctly maps Jellyfin node to Sunucu A', jellyMatch?.id === 'mon-sunucu-a');

    // Test SSO Match
    const ssoMatch = getMonitor('XIVIZLEY SSO Hub', 'sso-auth');
    assert('2.5 Store Match: Correctly maps SSO node to mon-sso', ssoMatch?.id === 'mon-sso');

    // Test Unknown Module Non-Match (Graceful null)
    const unknownMatch = getMonitor('Unrelated Python Script', 'my-script');
    assert('2.6 Store Match: Returns null for non-monitored arbitrary service', unknownMatch === null);
  } catch (err: any) {
    assert('2.X Store Matching Failed with exception', false, err.message);
  }

  console.log('\n====================================================');
  console.log(`P5 TEST RESULTS SUMMARY: ${passed}/${total} PASSED, ${total - passed} FAILED`);
  console.log('====================================================\n');

  if (passed === total) {
    console.log('🎉 ALL P5 PULSE INTEGRATION TESTS PASSED!\n');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Kritik test hatası:', err);
  process.exit(1);
});
