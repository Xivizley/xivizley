/**
 * Abonelikten çıkma (List-Unsubscribe) testleri — lib/unsubscribe.ts.
 *
 * Neden: Gmail/Yahoo toplu gönderici kuralları `List-Unsubscribe` ve
 * `List-Unsubscribe-Post: List-Unsubscribe=One-Click` ister. Token
 * veritabanısız (HMAC) olduğu için imza doğrulamasının ve sır yokken
 * özelliğin sessizce kapanmasının korunması gerekir.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildEmailPayload, loadConfig, type EnvLike } from '../lib/sendpulse-api/index';
import {
  buildUnsubscribeHeaders,
  buildUnsubscribeUrl,
  createUnsubscribeToken,
  normalizeEmail,
  resolveSiteUrl,
  verifyUnsubscribeToken,
  type UnsubscribeEnv,
} from '../lib/unsubscribe';

// gitleaks: test fixture — gerçek sır değildir.
const SECRET = 'TEST_FIXTURE_unsubscribe_secret_0123456789';

const ENV: UnsubscribeEnv = {
  NEWSLETTER_UNSUBSCRIBE_SECRET: SECRET,
  NEXT_PUBLIC_SITE_URL: 'https://xivizley.com.tr/',
  SENDPULSE_API_FROM_EMAIL: 'alperen@xivizley.com.tr',
};

test('token: aynı e-posta için üretilir ve doğrulanır (küçük harfe normalize)', () => {
  const token = createUnsubscribeToken('Deneme@Example.com', ENV);
  assert.ok(token);
  assert.equal(verifyUnsubscribeToken(token, ENV), 'deneme@example.com');
  assert.equal(normalizeEmail('  Deneme@Example.COM '), 'deneme@example.com');
});

test('token: bozulmuş imza, farklı sır ve geçersiz biçim reddedilir', () => {
  const token = createUnsubscribeToken('deneme@example.com', ENV) as string;
  assert.equal(
    verifyUnsubscribeToken(token, { ...ENV, NEWSLETTER_UNSUBSCRIBE_SECRET: 'TEST_FIXTURE_alternate_secret_987654321' }),
    null
  );
  const tampered = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');
  assert.equal(verifyUnsubscribeToken(tampered, ENV), null);
  assert.equal(verifyUnsubscribeToken('gecersiz-token', ENV), null);
  assert.equal(verifyUnsubscribeToken('a.b.c', ENV), null);
  assert.equal(verifyUnsubscribeToken(null, ENV), null);
});

test('token: sır yoksa veya çok kısaysa özellik kapalı (uydurma bağlantı yok)', () => {
  assert.equal(createUnsubscribeToken('a@b.co', {}), null);
  assert.equal(createUnsubscribeToken('a@b.co', { NEWSLETTER_UNSUBSCRIBE_SECRET: 'kisa' }), null);
  assert.equal(buildUnsubscribeUrl('a@b.co', {}), null);
  assert.deepEqual(buildUnsubscribeHeaders('a@b.co', {}), {});
});

test('başlıklar: List-Unsubscribe + mailto + One-Click', () => {
  const headers = buildUnsubscribeHeaders('deneme@example.com', ENV);
  const listUnsubscribe = headers['List-Unsubscribe'];
  assert.ok(listUnsubscribe);
  assert.match(listUnsubscribe, /^<https:\/\/xivizley\.com\.tr\/api\/newsletter\/unsubscribe\?token=/);
  assert.ok(listUnsubscribe.includes('<mailto:alperen@xivizley.com.tr?subject=unsubscribe>'));
  assert.equal(headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
});

test('URL: site kökü sondaki eğik çizgileri temizler', () => {
  assert.equal(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'https://ornek.test///' }), 'https://ornek.test');
  assert.equal(resolveSiteUrl({}), 'https://xivizley.com.tr');
  assert.match(buildUnsubscribeUrl('a@b.co', ENV) ?? '', /^https:\/\/xivizley\.com\.tr\/api\/newsletter\/unsubscribe\?token=/);
});

test('SendPulse API gövdesi: başlıklar taşınır, CRLF temizlenir', () => {
  const payload = buildEmailPayload(
    {
      to: 'alici@example.com',
      subject: 'Merhaba',
      text: 'govde',
      headers: { 'List-Unsubscribe': '<https://ornek.test/u>\r\nBcc: kotu@example.com' },
    },
    loadConfig({ env: { SENDPULSE_API_KEY: 'TEST_FIXTURE_key_0123456789', ...ENV } as EnvLike })
  );
  const value = payload.email.headers?.['List-Unsubscribe'];
  assert.ok(value);
  assert.doesNotMatch(value, /[\r\n]/);
  assert.ok(value.startsWith('<https://ornek.test/u>'));
});

test('SendPulse API gövdesi: başlık verilmezse alan eklenmez', () => {
  const payload = buildEmailPayload(
    { to: 'alici@example.com', subject: 'Merhaba', text: 'govde' },
    loadConfig({ env: { SENDPULSE_API_KEY: 'TEST_FIXTURE_key_0123456789', ...ENV } as EnvLike })
  );
  assert.equal(payload.email.headers, undefined);
});
