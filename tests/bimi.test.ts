/**
 * BIMI hazırlık denetimi testleri (scripts/bimi-check.mts).
 *
 * Neden: Gmail'de gönderici profil resmi yalnızca BIMI + VMC ile görünür.
 * Bu yardımcılar yanlış SVG/kayıt yüzünden "sessizce görünmeyen logo"
 * durumunu yakalar (baseProfile, kare viewBox, harici kaynak vb.).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { inspectBimiSvg, isDmarcEnforced, parseBimiRecord } from '../lib/bimi';

test('isDmarcEnforced: sadece quarantine/reject + pct=100 geçer', () => {
  assert.equal(isDmarcEnforced('v=DMARC1; p=quarantine; adkim=r; aspf=r;'), true);
  assert.equal(isDmarcEnforced('v=DMARC1; p=reject; pct=100'), true);
  assert.equal(isDmarcEnforced('v=DMARC1; p=none'), false);
  assert.equal(isDmarcEnforced('v=DMARC1; p=quarantine; pct=50'), false);
});

const VALID = `<svg xmlns="http://www.w3.org/2000/svg" version="1.2" baseProfile="tiny-ps" width="512" height="512" viewBox="0 0 512 512">
  <title>XIVIZLEY</title>
  <rect width="512" height="512" fill="#0c182b"/>
  <path fill="#00f2fe" d="M256 106 L148.8 277.4 L256 277.4 L213.1 406 L363.1 223.9 L256 223.9 Z"/>
</svg>`;

test('inspectBimiSvg: depodaki logo geçerli', () => {
  const { problems, warnings } = inspectBimiSvg(VALID);
  assert.deepEqual(problems, []);
  assert.deepEqual(warnings, []);
});

test('inspectBimiSvg: baseProfile ve title zorunlu', () => {
  const { problems } = inspectBimiSvg('<svg viewBox="0 0 512 512"><rect width="512" height="512"/></svg>');
  assert.ok(problems.some((p) => p.includes('tiny-ps')));
  assert.ok(problems.some((p) => p.includes('<title>')));
});

test('inspectBimiSvg: kare olmayan logo ve harici kaynak reddedilir', () => {
  const { problems } = inspectBimiSvg(
    `<svg baseProfile="tiny-ps" viewBox="0 0 1200 630"><title>X</title><image href="https://example.com/a.png"/></svg>`
  );
  assert.ok(problems.some((p) => p.includes('kare')));
  assert.ok(problems.some((p) => p.includes('<image>')));
  assert.ok(problems.some((p) => p.includes('Harici kaynak')));
});

test('parseBimiRecord: l/a/avp anahtarlarını ayıklar', () => {
  assert.deepEqual(parseBimiRecord('v=BIMI1; l=https://xivizley.com.tr/bimi/xivizley-logo.svg;'), {
    v: 'BIMI1',
    l: 'https://xivizley.com.tr/bimi/xivizley-logo.svg',
  });
  assert.equal(
    parseBimiRecord('v=BIMI1; l=https://a/b.svg; a=https://a/vmc.pem').a,
    'https://a/vmc.pem'
  );
});
