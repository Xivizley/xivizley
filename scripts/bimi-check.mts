// ============================================================
// XIVIZLEY — BIMI (Gmail profil resmi) hazırlık denetimi
// scripts/bimi-check.mts
// ============================================================
// Gmail, gönderici logosunu yalnızca BIMI + **VMC** (Verified Mark
// Certificate) ile gösterir; Gravatar/kontak fotoğrafı kullanmaz.
// Bu script ücretsiz tarafı doğrular: DMARC enforcement, BIMI TXT kaydı,
// SVG'nin SVG Tiny PS kurallarına uygunluğu ve HTTPS erişilebilirliği.
//
//   npm run verify:bimi                 # xivizley.com.tr
//   npm run verify:bimi -- --domain example.com --selector default

import { resolveTxt } from 'node:dns/promises';

import { inspectBimiSvg, isDmarcEnforced, parseBimiRecord } from '../lib/bimi';

const DEFAULT_DOMAIN = 'xivizley.com.tr';

function resolveFlag(argv: string[], name: string, fallback: string): string {
  const index = argv.indexOf(`--${name}`);
  const value = index >= 0 ? argv[index + 1] : undefined;
  return value && !value.startsWith('--') ? value : fallback;
}

async function txt(name: string): Promise<string[]> {
  try {
    const records = await resolveTxt(name);
    return records.map((chunks) => chunks.join(''));
  } catch {
    return [];
  }
}

async function main(): Promise<number> {
  const domain = resolveFlag(process.argv, 'domain', DEFAULT_DOMAIN);
  const selector = resolveFlag(process.argv, 'selector', 'default');
  const bimiHost = `${selector}._bimi.${domain}`;
  let blocking = 0;

  console.log(`\nBIMI hazırlık denetimi — ${domain}\n${'─'.repeat(52)}`);

  // 1) DMARC enforcement (BIMI ön koşulu)
  const dmarc = (await txt(`_dmarc.${domain}`)).find((r) => /^v=DMARC1/i.test(r.trim()));
  if (!dmarc) {
    console.log('✖ DMARC kaydı yok — BIMI için zorunlu.');
    blocking++;
  } else {
    const enforced = isDmarcEnforced(dmarc);
    console.log(`${enforced ? '✓' : '✖'} DMARC: ${dmarc.trim()}`);
    if (!enforced) {
      console.log('   → BIMI, p=quarantine|reject ve pct=100 ister.');
      blocking++;
    }
    if (parseBimiRecord(dmarc).rua === undefined) {
      console.log('   ℹ rua= yok: kimlik doğrulama raporları alınmıyor.');
    }
  }

  // 2) BIMI TXT kaydı
  const bimi = (await txt(bimiHost)).find((r) => /^v=BIMI1/i.test(r.trim()));
  if (!bimi) {
    console.log(`✖ ${bimiHost} TXT kaydı yok — logo hiçbir istemcide görünmez.`);
    console.log(`   Eklenecek: v=BIMI1; l=https://${domain}/bimi/xivizley-logo.svg;`);
    return blocking + 1;
  }

  const tags = parseBimiRecord(bimi.trim().replace(/^v=BIMI1;?/i, 'v=BIMI1;'));
  console.log(`✓ BIMI: ${bimi.trim()}`);

  // 3) Logo erişimi + SVG Tiny PS uygunluğu
  const logoUrl = tags.l;
  if (!logoUrl) {
    console.log('✖ BIMI kaydında l= yok.');
    blocking++;
  } else if (!logoUrl.startsWith('https://')) {
    console.log('✖ l= HTTPS olmalı.');
    blocking++;
  } else {
    try {
      const response = await fetch(logoUrl, { redirect: 'follow' });
      const contentType = response.headers.get('content-type') ?? '';
      const body = await response.text();
      console.log(`  Logo: HTTP ${response.status} · ${contentType} · ${Buffer.byteLength(body, 'utf8')} bayt`);
      if (!response.ok) {
        console.log('✖ Logo erişilemedi.');
        blocking++;
      }
      if (!/svg/i.test(contentType)) {
        console.log('✖ Content-Type image/svg+xml olmalı (download/attachment olarak sunulursa reddedilir).');
        blocking++;
      }
      const inspection = inspectBimiSvg(body);
      for (const problem of inspection.problems) {
        console.log(`✖ ${problem}`);
        blocking++;
      }
      for (const warning of inspection.warnings) console.log(`  ⚠ ${warning}`);
    } catch (error) {
      console.log(`✖ Logo indirilemedi: ${error instanceof Error ? error.message : String(error)}`);
      blocking++;
    }
  }

  // 4) Sertifika — Gmail şartı
  if (tags.a) {
    console.log(`✓ Sertifika (a=): ${tags.a}`);
  } else {
    console.log('  ℹ a= (VMC/CMC) yok — Gmail ve Apple logo göstermez; Yahoo gösterebilir.');
  }

  console.log(
    blocking === 0
      ? '\nSonuç: DNS + SVG tarafı hazır; Gmail için sıradaki adım VMC alıp a= eklemek.\n'
      : `\nSonuç: ${blocking} engelleyici sorun var.\n`
  );
  return blocking;
}

if (process.argv[1]?.endsWith('bimi-check.mts')) {
  process.exitCode = await main();
}
