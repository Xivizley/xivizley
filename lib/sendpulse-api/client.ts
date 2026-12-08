// ============================================================
// XIVIZLEY — SendPulse REST istemcisi (Bearer auth, OAuth yok)
// lib/sendpulse-api/client.ts
//
//   POST /smtp/emails  → e-posta gönderir
//   GET  /user/info    → anahtarı doğrular
//   request(path)      → addressbook / CRM / push gibi diğer çağrılar
// ============================================================

import {
  loadConfig,
  loadHttpConfig,
  type EnvLike,
  type SendPulseConfig,
  type SendPulseHttpConfig,
} from './config';
import { ConfigError, SendPulseApiError, SendPulseNetworkError } from './errors';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── Metin yardımcıları ─────────────────────────────────────

/** Kullanıcı girdisinden CR/LF siler (SMTP başlık enjeksiyonu koruması). */
export function sanitizeHeader(value: string): string {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim();
}

/** HTML'in beş anlamlı karakterini kaçırır. */
export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** `text` alternatif parçası için küçük HTML → düz metin dönüşümü. */
export function htmlToText(html: string): string {
  return String(html ?? '')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, ' ')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ── E-posta gövdesi ────────────────────────────────────────

export interface SendEmailInput {
  /** Bir veya daha fazla alıcı adresi. */
  to: string | readonly string[];
  subject: string;
  /** HTML gövde. Verilmezse `text` bir <p> içine sarılır. */
  html?: string;
  /** Düz metin gövde. Verilmezse HTML'den türetilir. */
  text?: string;
  /** Yapılandırılmış göndericiyi geçersiz kılar (SendPulse'ta doğrulanmış olmalı). */
  from?: { email?: string; name?: string };
  /** Ek e-posta başlıkları (ör. `List-Unsubscribe`). CRLF temizlenir. */
  headers?: Record<string, string>;
}

export interface SendPulseEmailPayload {
  email: {
    subject: string;
    html: string;
    text: string;
    from: { email: string; name?: string };
    to: Array<{ email: string }>;
    /** Yalnızca verildiğinde gönderilir (SendPulse `headers` alanı). */
    headers?: Record<string, string>;
  };
}

/**
 * SendPulse'un beklediği gövdeyi üretir:
 *   { email: { subject, html, text, from: { email, name }, to: [{ email }] } }
 * Gönderim yapmadan denetlenebilsin diye ayrıca dışa açılır.
 */
export function buildEmailPayload(input: SendEmailInput, config: SendPulseConfig): SendPulseEmailPayload {
  const rawRecipients = Array.isArray(input.to) ? input.to : [input.to as string];
  const recipients = rawRecipients.map(sanitizeHeader).filter((value) => value !== '');
  if (recipients.length === 0) {
    throw new ConfigError('sendEmail: en az bir alıcı ("to") gerekli');
  }
  for (const recipient of recipients) {
    if (!EMAIL_REGEX.test(recipient)) {
      throw new ConfigError(`sendEmail: geçersiz alıcı adresi "${recipient}"`);
    }
  }

  const subject = sanitizeHeader(input.subject);
  if (!subject) throw new ConfigError('sendEmail: "subject" gerekli');

  const html = (input.html ?? '').trim();
  const text = (input.text ?? '').trim() || (html ? htmlToText(html) : '');
  if (!html && !text) throw new ConfigError('sendEmail: "html" veya "text" verilmeli');

  const fromEmail = sanitizeHeader(input.from?.email ?? config.fromEmail);
  if (!EMAIL_REGEX.test(fromEmail)) {
    throw new ConfigError(`sendEmail: geçersiz gönderici adresi "${fromEmail}"`);
  }
  const fromName = sanitizeHeader(input.from?.name ?? config.fromName ?? '');

  // Başlıklar: CRLF temizlenir, boş anahtar/değer atlanır (header injection).
  const headers: Record<string, string> = {};
  for (const [rawKey, rawValue] of Object.entries(input.headers ?? {})) {
    const key = sanitizeHeader(rawKey);
    const value = sanitizeHeader(rawValue);
    if (key && value) headers[key] = value;
  }

  return {
    email: {
      subject,
      html: html || `<p>${escapeHtml(text).replace(/\n/g, '<br>')}</p>`,
      text: text || htmlToText(html),
      from: fromName ? { email: fromEmail, name: fromName } : { email: fromEmail },
      to: recipients.map((recipient) => ({ email: recipient })),
      ...(Object.keys(headers).length > 0 ? { headers } : {}),
    },
  };
}

// ── HTTP çekirdeği (tüm SendPulse çağrıları buradan geçer) ─

export type SendPulseMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface SendPulseRequestOptions {
  method?: SendPulseMethod;
  body?: unknown;
}

export interface SendPulseResponse {
  status: number;
  raw: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseJson(rawText: string): unknown {
  if (!rawText.trim()) return undefined;
  try {
    return JSON.parse(rawText);
  } catch {
    return rawText;
  }
}

/**
 * SendPulse REST üzerine ince, bağımlılıksız HTTP katmanı.
 * Kimlik doğrulama düz `Authorization: Bearer <SENDPULSE_API_KEY>` başlığıdır.
 */
export class SendPulseHttp {
  readonly config: SendPulseHttpConfig;
  #fetchImpl: typeof fetch;

  constructor(config: SendPulseHttpConfig, fetchImpl?: typeof fetch) {
    const impl = fetchImpl ?? globalThis.fetch;
    if (typeof impl !== 'function') {
      throw new ConfigError('fetch bulunamadı — Node 18+ kullanın veya `fetchImpl` geçin.');
    }
    this.config = config;
    this.#fetchImpl = impl;
  }

  async request(path: string, options: SendPulseRequestOptions = {}): Promise<SendPulseResponse> {
    const method = options.method ?? 'GET';
    const url = `${this.config.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.config.apiKey}`,
      Accept: 'application/json',
      'User-Agent': this.config.userAgent,
    };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';

    const signal =
      typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(this.config.timeoutMs) : undefined;

    let response: Response;
    try {
      response = await this.#fetchImpl(url, {
        method,
        headers,
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        ...(signal ? { signal } : {}),
      });
    } catch (cause) {
      const reason = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
      throw new SendPulseNetworkError(
        `${method} ${url} HTTP yanıtı üretmedi (${reason}). Ağı/DNS'i ve ${this.config.timeoutMs}ms zaman aşımını kontrol edin.`,
        cause
      );
    }

    const rawText = await response.text().catch(() => '');
    const raw = parseJson(rawText);
    const retryAfter = response.headers.get('retry-after');

    if (!response.ok) {
      throw new SendPulseApiError({
        status: response.status,
        method,
        url,
        body: raw ?? rawText,
        retryAfter,
      });
    }

    // SendPulse bazen HTTP 200 ile { result: false } döner.
    if (isRecord(raw) && raw.result === false) {
      throw new SendPulseApiError({
        status: response.status,
        method,
        url,
        body: raw,
        retryAfter,
        reason: `${method} ${url} HTTP ${response.status} döndü ama result:false`,
      });
    }

    return { status: response.status, raw };
  }
}

export interface SendPulseHttpOptions {
  env?: EnvLike;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Yalnızca anahtar/adres gerektiren çağrılar için (gönderici adresi istemez). */
export function createSendPulseHttp(options: SendPulseHttpOptions = {}): SendPulseHttp {
  const env = options.env;
  const timeoutMs = options.timeoutMs;
  const config = loadHttpConfig({
    ...(env ? { env } : {}),
    ...(timeoutMs ? { timeoutMs } : {}),
  });
  return new SendPulseHttp(config, options.fetchImpl);
}

// ── E-posta istemcisi ─────────────────────────────────────

export interface SendEmailResult {
  success: true;
  status: number;
  /** SendPulse'un döndürdüğü mesaj kimliği (varsa). */
  id?: string;
  raw: unknown;
}

export interface VerifyAuthResult {
  success: true;
  status: number;
  /** GET /user/info hesap detayları (şema plana göre değişir). */
  account: Record<string, unknown>;
  raw: unknown;
}

export interface SendPulseClientOptions extends SendPulseHttpOptions {
  /** Hazır yapılandırma; verilmezse env'den okunur (fail-closed). */
  config?: SendPulseConfig;
}

export class SendPulseClient {
  readonly config: SendPulseConfig;
  readonly http: SendPulseHttp;

  constructor(options: SendPulseClientOptions = {}) {
    const env = options.env;
    const timeoutMs = options.timeoutMs;
    this.config =
      options.config ??
      loadConfig({
        ...(env ? { env } : {}),
        ...(timeoutMs ? { timeoutMs } : {}),
      });
    this.http = new SendPulseHttp(this.config, options.fetchImpl);
  }

  /** GET /user/info — e-posta göndermeden anahtarın geçerliliğini kanıtlar. */
  async verifyAuth(): Promise<VerifyAuthResult> {
    const { status, raw } = await this.http.request('/user/info');
    return { success: true, status, account: isRecord(raw) ? raw : {}, raw };
  }

  /** POST /smtp/emails — tek bir işlemsel e-posta gönderir. */
  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    const payload = buildEmailPayload(input, this.config);
    const { status, raw } = await this.http.request('/smtp/emails', { method: 'POST', body: payload });

    const id = isRecord(raw) && typeof raw.id === 'string' && raw.id ? raw.id : undefined;
    return { success: true, status, ...(id ? { id } : {}), raw };
  }
}

/** Kolaylık fabrikası: `const client = createSendPulseClient();` */
export function createSendPulseClient(options: SendPulseClientOptions = {}): SendPulseClient {
  return new SendPulseClient(options);
}
