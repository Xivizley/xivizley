/**
 * Gönderici çözümleme testleri (lib/email.ts).
 *
 * Neden: API yolu (`SENDPULSE_API_FROM_EMAIL`) ile SMTP yedeği farklı adres
 * kullanırsa itibar ikiye bölünür ve DMARC hizalaması zayıflar. Bu testler
 * iki yolun **tek adrese** sabitlendiğini korur.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { resolveSender, resolveSenderAddress } from '../lib/email';

const KEYS = [
  'SENDPULSE_API_FROM_EMAIL',
  'SENDPULSE_API_FROM_NAME',
  'SMTP_FROM_EMAIL',
  'SMTP_FROM',
  'SMTP_FROM_NAME',
] as const;

function withEnv(env: Partial<Record<(typeof KEYS)[number], string>>, run: () => void): void {
  const saved = new Map<string, string | undefined>();
  for (const key of KEYS) {
    saved.set(key, process.env[key]);
    delete process.env[key];
  }
  Object.assign(process.env, env);
  try {
    run();
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('resolveSender: SENDPULSE_API_FROM_* en yüksek öncelik', () => {
  withEnv(
    {
      SENDPULSE_API_FROM_EMAIL: 'alperen@xivizley.com.tr',
      SENDPULSE_API_FROM_NAME: 'XIVIZLEY',
      SMTP_FROM_EMAIL: 'destek@xivizley.com.tr',
      SMTP_FROM: '"Eski" <eski@xivizley.com.tr>',
    },
    () => {
      assert.deepEqual(resolveSender(), { name: 'XIVIZLEY', address: 'alperen@xivizley.com.tr' });
      assert.equal(resolveSenderAddress(), 'alperen@xivizley.com.tr');
    }
  );
});

test('resolveSender: SMTP_FROM "Marka <adres>" biçiminden adresi çıkarır', () => {
  withEnv({ SMTP_FROM: '"XIVIZLEY" <alperen@xivizley.com.tr>' }, () => {
    assert.equal(resolveSenderAddress(), 'alperen@xivizley.com.tr');
    assert.equal(resolveSender().name, 'XIVIZLEY');
  });
});

test('resolveSender: hiçbir değişken yoksa güvenli varsayılana düşer', () => {
  withEnv({}, () => {
    assert.deepEqual(resolveSender(), { name: 'XIVIZLEY', address: 'destek@xivizley.com.tr' });
  });
});
