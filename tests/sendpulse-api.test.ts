import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildEmailPayload,
  ConfigError,
  createSendPulseClient,
  type EnvLike,
  hasSendPulseApiKey,
  loadConfig,
  maskSecret,
  SendPulseApiError,
  SendPulseNetworkError,
} from '../lib/sendpulse-api/index';

// gitleaks: değerler `TEST_FIXTURE_` önekiyle işaretli, gerçek sır değildir.
const API_KEY = 'TEST_FIXTURE_sendpulse_key_0123456789abcdef';
const SENDER = 'TEST_FIXTURE_sender@example.com';
const ENV: EnvLike = { SENDPULSE_API_KEY: API_KEY, SENDPULSE_API_FROM_EMAIL: SENDER };

type CapturedCall = { url: string; init: RequestInit; body: string | null };

function mockFetch(responder: (call: CapturedCall) => Response | Promise<Response>) {
  const calls: CapturedCall[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: CapturedCall = {
      url: String(input),
      init: init ?? {},
      body: typeof init?.body === 'string' ? init.body : null,
    };
    calls.push(call);
    return responder(call);
  }) as typeof fetch;
  return { impl, calls };
}

function onlyCall(calls: CapturedCall[]): CapturedCall {
  const call = calls[0];
  assert.ok(call, 'fetch çağrılmadı');
  assert.equal(calls.length, 1);
  return call;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function headerOf(call: CapturedCall, name: string): string | undefined {
  const headers = call.init.headers as Record<string, string> | undefined;
  return headers?.[name];
}

// ── Yapılandırma ────────────────────────────────────────────

test('loadConfig: anahtar yoksa istek atılmadan ConfigError fırlatır', () => {
  assert.throws(() => loadConfig({ env: {} }), (error: unknown) => {
    assert.ok(error instanceof ConfigError);
    assert.match(error.message, /SENDPULSE_API_KEY/);
    return true;
  });
});

test('loadConfig: gönderici tanımlı değilse ConfigError', () => {
  assert.throws(() => loadConfig({ env: { SENDPULSE_API_KEY: API_KEY } }), ConfigError);
});

test('loadConfig: SMTP_FROM_EMAIL yedeği kullanılır', () => {
  const config = loadConfig({ env: { SENDPULSE_API_KEY: API_KEY, SMTP_FROM_EMAIL: 'destek@xivizley.com.tr' } });
  assert.equal(config.fromEmail, 'destek@xivizley.com.tr');
});

test('loadConfig: SMTP_FROM yedeği "Marka <adres>" biçiminden adresi çıkarır', () => {
  const config = loadConfig({
    env: { SENDPULSE_API_KEY: API_KEY, SMTP_FROM: '"XIVIZLEY" <alperen@xivizley.com.tr>' },
  });
  assert.equal(config.fromEmail, 'alperen@xivizley.com.tr');
});

test('loadConfig: base URL sonundaki eğik çizgiler temizlenir', () => {
  const config = loadConfig({ env: { ...ENV, SENDPULSE_API_BASE_URL: 'https://api.sendpulse.com///' } });
  assert.equal(config.baseUrl, 'https://api.sendpulse.com');
});

test('loadConfig: http(s) dışı base URL reddedilir', () => {
  assert.throws(
    () => loadConfig({ env: { ...ENV, SENDPULSE_API_BASE_URL: 'ftp://api.sendpulse.com' } }),
    ConfigError
  );
});

test('maskSecret: sırrın ortasını gizler', () => {
  assert.equal(maskSecret(API_KEY), `${API_KEY.slice(0, 10)}…${API_KEY.slice(-4)}`);
  assert.match(maskSecret('kisa'), /^\*+$/);
});

test('hasSendPulseApiKey: yalnızca boş olmayan değeri kabul eder', () => {
  assert.equal(hasSendPulseApiKey({ SENDPULSE_API_KEY: API_KEY }), true);
  assert.equal(hasSendPulseApiKey({ SENDPULSE_API_KEY: '   ' }), false);
  assert.equal(hasSendPulseApiKey({}), false);
});

// ── Gövde üretimi ───────────────────────────────────────────

test('buildEmailPayload: SendPulse şemasına birebir uyar', () => {
  const payload = buildEmailPayload(
    { to: 'alici@example.com', subject: 'Merhaba', html: '<p>Selam</p>' },
    loadConfig({ env: ENV })
  );
  assert.deepEqual(payload, {
    email: {
      subject: 'Merhaba',
      html: '<p>Selam</p>',
      text: 'Selam',
      from: { email: SENDER },
      to: [{ email: 'alici@example.com' }],
    },
  });
});

test('buildEmailPayload: gönderici adı verilirse from.name eklenir', () => {
  const config = loadConfig({ env: { ...ENV, SMTP_FROM_NAME: 'XIVIZLEY' } });
  const payload = buildEmailPayload({ to: 'a@example.com', subject: 's', html: '<p>x</p>' }, config);
  assert.deepEqual(payload.email.from, { email: SENDER, name: 'XIVIZLEY' });
});

test('buildEmailPayload: yalnızca text verilirse HTML türetilir', () => {
  const payload = buildEmailPayload(
    { to: 'a@example.com', subject: 's', text: 'satir1\nsatir2' },
    loadConfig({ env: ENV })
  );
  assert.match(payload.email.html, /satir1<br>satir2/);
  assert.equal(payload.email.text, 'satir1\nsatir2');
});

test('buildEmailPayload: CR/LF başlıklardan temizlenir (başlık enjeksiyonu)', () => {
  const payload = buildEmailPayload(
    { to: 'a@example.com\r\n', subject: 'Konu\r\nBcc: kotu@example.com', html: '<p>x</p>' },
    loadConfig({ env: ENV })
  );
  assert.deepEqual(payload.email.to, [{ email: 'a@example.com' }]);
  assert.equal(payload.email.subject, 'Konu Bcc: kotu@example.com');
});

test('buildEmailPayload: geçersiz alıcı reddedilir', () => {
  assert.throws(
    () => buildEmailPayload({ to: 'gecersiz', subject: 's', html: '<p>x</p>' }, loadConfig({ env: ENV })),
    ConfigError
  );
});

// ── HTTP ────────────────────────────────────────────────────

test('verifyAuth: Bearer başlığıyla GET /user/info çağırır', async () => {
  const { impl, calls } = mockFetch(() => jsonResponse({ id: 9503330, name: 'Alperen' }));
  const client = createSendPulseClient({ env: ENV, fetchImpl: impl });

  const result = await client.verifyAuth();
  const call = onlyCall(calls);

  assert.equal(call.url, 'https://api.sendpulse.com/user/info');
  assert.equal(call.init.method, 'GET');
  assert.equal(headerOf(call, 'Authorization'), `Bearer ${API_KEY}`);
  assert.equal(result.status, 200);
  assert.equal(result.account.id, 9503330);
});

test('sendEmail: POST /smtp/emails gövdesi ve JSON başlığı doğru', async () => {
  const { impl, calls } = mockFetch(() => jsonResponse({ result: true, id: 'msg-1' }));
  const client = createSendPulseClient({ env: ENV, fetchImpl: impl });

  const result = await client.sendEmail({ to: 'alici@example.com', subject: 'Test', html: '<p>Merhaba</p>' });
  const call = onlyCall(calls);

  assert.equal(call.url, 'https://api.sendpulse.com/smtp/emails');
  assert.equal(call.init.method, 'POST');
  assert.equal(headerOf(call, 'Content-Type'), 'application/json');
  assert.match(call.body ?? '', /"subject":"Test"/);
  assert.equal(result.id, 'msg-1');
});

test('401: tipli hata ve anahtar odaklı ipucu', async () => {
  const { impl } = mockFetch(() => jsonResponse({ message: 'Client authentication failed' }, 401));
  const client = createSendPulseClient({ env: ENV, fetchImpl: impl });

  await assert.rejects(client.verifyAuth(), (error: unknown) => {
    assert.ok(error instanceof SendPulseApiError);
    assert.equal(error.status, 401);
    assert.equal(error.isAuthError, true);
    assert.match(error.message, /SENDPULSE_API_KEY/);
    return true;
  });
});

test('404 + "API key" mesajı anahtar odaklı ipucuna çevrilir', async () => {
  const { impl } = mockFetch(() => jsonResponse({ message: 'Invalid API key' }, 404));
  const client = createSendPulseClient({ env: ENV, fetchImpl: impl });

  await assert.rejects(client.verifyAuth(), (error: unknown) => {
    assert.ok(error instanceof SendPulseApiError);
    assert.match(error.message, /yeni anahtar/i);
    return true;
  });
});

test('422: gönderici reddi ayırt edilir', async () => {
  const { impl } = mockFetch(() => jsonResponse({ message: 'Sender is not valid' }, 422));
  const client = createSendPulseClient({ env: ENV, fetchImpl: impl });

  await assert.rejects(
    client.sendEmail({ to: 'a@example.com', subject: 's', html: '<p>x</p>' }),
    (error: unknown) => {
      assert.ok(error instanceof SendPulseApiError);
      assert.equal(error.isSenderRejected, true);
      assert.match(error.message, /SENDPULSE_API_FROM_EMAIL/);
      return true;
    }
  );
});

test('429: Retry-After saniyeye çevrilir (kota sabit kodlanmaz)', async () => {
  const { impl } = mockFetch(() => jsonResponse({ message: 'Too many requests' }, 429, { 'Retry-After': '42' }));
  const client = createSendPulseClient({ env: ENV, fetchImpl: impl });

  await assert.rejects(
    client.sendEmail({ to: 'a@example.com', subject: 's', html: '<p>x</p>' }),
    (error: unknown) => {
      assert.ok(error instanceof SendPulseApiError);
      assert.equal(error.isRateLimited, true);
      assert.equal(error.retryAfterSeconds, 42);
      return true;
    }
  );
});

test('HTTP 200 + result:false da hata sayılır', async () => {
  const { impl } = mockFetch(() => jsonResponse({ result: false, message: 'Something went wrong' }));
  const client = createSendPulseClient({ env: ENV, fetchImpl: impl });

  await assert.rejects(client.verifyAuth(), (error: unknown) => {
    assert.ok(error instanceof SendPulseApiError);
    assert.equal(error.status, 200);
    return true;
  });
});

test('ağ hatası SendPulseNetworkError olarak sarmalanır', async () => {
  const impl = (async () => {
    throw new TypeError('fetch failed');
  }) as typeof fetch;
  const client = createSendPulseClient({ env: ENV, fetchImpl: impl });

  await assert.rejects(client.verifyAuth(), (error: unknown) => {
    assert.ok(error instanceof SendPulseNetworkError);
    assert.match(error.message, /fetch failed/);
    return true;
  });
});

