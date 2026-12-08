/**
 * Hoş geldin e-postası şablon testleri (lib/email.ts).
 *
 * Neden: Gmail "Tanıtımlar" sekmesine düşmenin başlıca nedeni içerik tonuydu
 * (gradient hero, emoji'li konu, büyük CTA). Varsayılan `transactional`
 * varyantın o sinyalleri geri getirmediğini ve `branded`'ın A/B için hâlâ
 * seçilebildiğini bu testler korur.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildWelcomeEmail, resolveWelcomeVariant } from '../lib/email';

test('resolveWelcomeVariant: varsayılan transactional', () => {
  assert.equal(resolveWelcomeVariant({}), 'transactional');
  assert.equal(resolveWelcomeVariant({ NEWSLETTER_WELCOME_VARIANT: '  ' }), 'transactional');
  assert.equal(resolveWelcomeVariant({ NEWSLETTER_WELCOME_VARIANT: 'bilinmeyen' }), 'transactional');
});

test('resolveWelcomeVariant: branded A/B için seçilebilir (büyük/küçük harf duyarsız)', () => {
  assert.equal(resolveWelcomeVariant({ NEWSLETTER_WELCOME_VARIANT: 'branded' }), 'branded');
  assert.equal(resolveWelcomeVariant({ NEWSLETTER_WELCOME_VARIANT: ' BRANDED ' }), 'branded');
});

test('transactional: konu satırında emoji ve ünlem yok', () => {
  const { subject } = buildWelcomeEmail('deneme@example.com');
  assert.equal(subject, 'Bülten aboneliğiniz onaylandı — XIVIZLEY');
  assert.doesNotMatch(subject, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  assert.ok(!subject.includes('!'));
});

test('transactional: pazarlama sinyalleri yok, alıcı ve çıkış bilgisi var', () => {
  const { html, text } = buildWelcomeEmail('deneme@example.com', 'transactional');
  assert.doesNotMatch(html, /linear-gradient/);
  assert.doesNotMatch(html, /class="btn"/);
  assert.ok(!html.includes('150 Popüler Modül'));
  assert.ok(!html.includes('🚀'));
  assert.ok(html.includes('deneme@example.com'));
  assert.ok(html.includes('abonelikten çık'));
  assert.ok(text.includes('deneme@example.com'));
  assert.ok(text.includes('https://xivizley.com.tr/architect'));
  assert.doesNotMatch(text, /[\u{1F300}-\u{1FAFF}]/u);
});

test('transactional: HTML injection adresi kaçırılır', () => {
  const { html } = buildWelcomeEmail('a<b>"x"@example.com');
  assert.ok(!html.includes('<b>'));
  assert.ok(html.includes('a&lt;b&gt;'));
});

test('branded: eski görsel şablon hâlâ üretilebiliyor', () => {
  const { subject, html } = buildWelcomeEmail('deneme@example.com', 'branded');
  assert.ok(subject.includes('🚀'));
  assert.match(html, /linear-gradient/);
  assert.ok(html.includes('deneme@example.com'));
});
