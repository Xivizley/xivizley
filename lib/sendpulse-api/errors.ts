// ============================================================
// XIVIZLEY — SendPulse API hataları
// lib/sendpulse-api/errors.ts
//
// Her non-2xx yanıtı; durum kodu, istek, gövde ve eyleme dönük
// bir ipucu taşıyan tipli bir hataya dönüşür. Böylece "sessiz
// başarısızlık" yerine loglarda okunabilir bir neden kalır.
// ============================================================

/** Zorunlu env değeri eksik/bozuk olduğunda fırlatılır (istek atılmaz). */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

/** HTTP yanıtı hiç alınamadığında (DNS/TLS/timeout) fırlatılır. */
export class SendPulseNetworkError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'SendPulseNetworkError';
  }
}

const MAX_BODY_CHARS = 1200;

function truncate(value: string): string {
  return value.length > MAX_BODY_CHARS ? `${value.slice(0, MAX_BODY_CHARS)}…` : value;
}

function stringifyBody(body: unknown): string {
  if (body === null || body === undefined) return '';
  if (typeof body === 'string') return truncate(body);
  try {
    return truncate(JSON.stringify(body));
  } catch {
    return truncate(String(body));
  }
}

/**
 * SendPulse hata gövdelerindeki okunabilir mesajları toplar. Gözlenen şemalar:
 *   { message, errors: { field: [msg] } }
 *   { error: "invalid_grant", error_description: "..." }
 *   { result: false, message: "..." }
 */
export function extractMessages(body: unknown): string[] {
  if (!body || typeof body !== 'object') return [];

  const out: string[] = [];
  const record = body as Record<string, unknown>;

  for (const key of ['message', 'error_description', 'error'] as const) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) out.push(value.trim());
  }

  const errors = record.errors;
  if (Array.isArray(errors)) {
    for (const item of errors) {
      if (typeof item === 'string') out.push(item);
      else if (item && typeof item === 'object') {
        const message = (item as Record<string, unknown>).message;
        if (typeof message === 'string') out.push(message);
      }
    }
  } else if (errors && typeof errors === 'object') {
    for (const value of Object.values(errors as Record<string, unknown>)) {
      if (Array.isArray(value)) {
        for (const item of value) if (typeof item === 'string') out.push(item);
      } else if (typeof value === 'string') {
        out.push(value);
      }
    }
  }

  return [...new Set(out)];
}

function hintFor(status: number, detail: string): string | undefined {
  if (status === 401 || status === 403) {
    return 'Kimlik doğrulanamadı — SENDPULSE_API_KEY değerini kontrol edin. İstemci anahtarı doğrudan "Authorization: Bearer <key>" olarak gönderir; iptal/döndürülmüş anahtar burada hata verir (OAuth token takası yapılmaz).';
  }
  if (status === 422 && /sender/i.test(detail)) {
    return 'SendPulse göndericiyi reddetti — SENDPULSE_API_FROM_EMAIL doğrulanmış ve aktif bir gönderici olmalı (SMTP Test planında yalnızca devtest@sendpulseemail.com çalışır).';
  }
  if (status === 422) {
    return 'SendPulse payload\'ı reddetti — alıcı adresini ve e-posta gövdesini kontrol edin.';
  }
  if (status === 429) {
    return 'Hız limiti/gönderim kotası doldu — Retry-After süresini bekleyin ve planınızın kotasını gözetin (bu istemci hiçbir limiti sabit kodlamaz).';
  }
  if (status === 404) {
    if (/api ?key/i.test(detail)) {
      return 'SendPulse API anahtarını reddetti (bozuk veya iptal edilmiş) — panelden (Settings -> API) yeni anahtar üretip SENDPULSE_API_KEY değerini güncelleyin.';
    }
    return 'Endpoint bulunamadı — SENDPULSE_API_BASE_URL değerini kontrol edin (varsayılan: https://api.sendpulse.com).';
  }
  if (status >= 500) {
    return 'SendPulse sunucu hatası — mesajın kaybolduğunu varsaymadan önce artan bekleme ile yeniden deneyin.';
  }
  return undefined;
}

export interface SendPulseApiErrorOptions {
  /** SendPulse'un döndürdüğü HTTP durum kodu. */
  status: number;
  /** Başarısız isteğin HTTP metodu. */
  method: string;
  /** İsteğin tam adresi (API anahtarı asla burada yer almaz). */
  url: string;
  /** Ayrıştırılmış gövde; JSON değilse ham metin. */
  body?: unknown;
  /** Retry-After başlığı (varsa). */
  retryAfter?: string | null;
  /** "HTTP <status>" ifadesini değiştirir (ör. HTTP 200 + result:false). */
  reason?: string;
  cause?: unknown;
}

/** Non-2xx (veya mantıksal olarak başarısız) her SendPulse yanıtı için tipli hata. */
export class SendPulseApiError extends Error {
  readonly status: number;
  readonly method: string;
  readonly url: string;
  readonly body: unknown;
  readonly retryAfter: string | null;
  readonly detail: string;

  constructor(options: SendPulseApiErrorOptions) {
    const detail = extractMessages(options.body).join(' | ') || stringifyBody(options.body);
    const hint = hintFor(options.status, detail);
    const head = options.reason ?? `${options.method} ${options.url} HTTP ${options.status} ile başarısız`;

    const parts = [head];
    if (detail) parts.push(detail);
    if (options.retryAfter) parts.push(`retry-after: ${options.retryAfter}s`);
    if (hint) parts.push(`ipucu: ${hint}`);

    super(parts.join(' — '), options.cause === undefined ? undefined : { cause: options.cause });

    this.name = 'SendPulseApiError';
    this.status = options.status;
    this.method = options.method;
    this.url = options.url;
    this.body = options.body;
    this.retryAfter = options.retryAfter ?? null;
    this.detail = detail;
  }

  /** 401/403 — API anahtarı eksik, geçersiz veya iptal edilmiş. */
  get isAuthError(): boolean {
    return this.status === 401 || this.status === 403;
  }

  /** 429 — geri çekilip sonra tekrar denemeli. */
  get isRateLimited(): boolean {
    return this.status === 429;
  }

  /** Gönderici adresi reddedildi ("Sender is not valid"). */
  get isSenderRejected(): boolean {
    return this.status === 422 && /sender/i.test(this.detail);
  }

  /** Retry-After başlığının saniye karşılığı (yalnızca düz sayıysa). */
  get retryAfterSeconds(): number | undefined {
    if (!this.retryAfter) return undefined;
    const seconds = Number(this.retryAfter);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
  }
}

