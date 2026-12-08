// ============================================================
// XIVIZLEY — SendPulse API yapılandırması (yalnızca env, fail-closed)
// lib/sendpulse-api/config.ts
// ============================================================

import { ConfigError } from './errors';

/**
 * Ortam değişkenleri için asgari yüzey. `NodeJS.ProcessEnv` yerine bunu kullanıyoruz:
 * Next.js `NODE_ENV`'i zorunlu alan olarak genişlettiği için testlerde dar nesne
 * literal'i geçirmek aksi halde tip hatası verir.
 */
export type EnvLike = Readonly<Record<string, string | undefined>>;

export const DEFAULT_BASE_URL = 'https://api.sendpulse.com';
export const DEFAULT_TIMEOUT_MS = 15_000;
export const DEFAULT_USER_AGENT = 'xivizley-sendpulse-api/1.0';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Gönderici adresi için kabul edilen env anahtarları, öncelik sırasıyla.
 * `SMTP_FROM*` yedekleri, aynı doğrulanmış göndericinin SMTP tarafında da
 * kullanılmasından gelir: API yoluna geçerken yeni bir ortam değişkeni
 * eklemek zorunda kalmayalım. Vercel'de prod değişkeni `SMTP_FROM` adıyla
 * tanımlı olduğu için o da listede.
 */
const FROM_EMAIL_KEYS = ['SENDPULSE_API_FROM_EMAIL', 'SMTP_FROM_EMAIL', 'SMTP_FROM'] as const;
const FROM_NAME_KEYS = ['SENDPULSE_API_FROM_NAME', 'SMTP_FROM_NAME'] as const;

/** `"Marka" <adres@alan>` biçimini düz adrese indirger. */
function normalizeAddress(raw: string): string {
  const bracketed = raw.match(/<([^<>]+)>/);
  return (bracketed?.[1] ?? raw).trim();
}


export interface SendPulseConfig {
  /** SendPulse API anahtarı; `Authorization: Bearer <apiKey>` olarak gönderilir. */
  readonly apiKey: string;
  /** Sondaki eğik çizgi temizlenmiş API kök adresi. */
  readonly baseUrl: string;
  /** Doğrulanmış, aktif gönderici adresi. */
  readonly fromEmail: string;
  /** Opsiyonel gönderici görünen adı. */
  readonly fromName?: string;
  /** İstek başına zaman aşımı (ms). */
  readonly timeoutMs: number;
  /** Her istekte gönderilen User-Agent. */
  readonly userAgent: string;
}

export interface SendPulseHttpConfig {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly userAgent: string;
}

export interface LoadConfigOptions {
  /** Ortam kaynağı (varsayılan: process.env). */
  env?: EnvLike;
  /** Zaman aşımını geçersiz kıl (ms). */
  timeoutMs?: number;
  /** User-Agent başlığını geçersiz kıl. */
  userAgent?: string;
}

function readVar(env: EnvLike, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const raw = env[key];
    if (typeof raw !== 'string') continue;
    const value = raw.trim();
    if (value !== '') return value;
  }
  return undefined;
}

function resolveBaseUrl(env: EnvLike): string {
  const raw = readVar(env, ['SENDPULSE_API_BASE_URL']) ?? DEFAULT_BASE_URL;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new ConfigError(`SENDPULSE_API_BASE_URL geçerli bir URL değil: "${raw}"`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ConfigError(
      `SENDPULSE_API_BASE_URL http(s) olmalı, "${parsed.protocol}" geldi — kimlik bilgisi bu adres üzerinden gönderilmez`
    );
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

function resolveTimeout(options: LoadConfigOptions): number {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new ConfigError(`timeoutMs pozitif bir sayı olmalı, ${timeoutMs} geldi`);
  }
  return timeoutMs;
}

/** API anahtarı tanımlı mı? (SMTP'ye geri düşmek için hızlı kontrol.) */
export function hasSendPulseApiKey(env: EnvLike = process.env): boolean {
  return Boolean(readVar(env, ['SENDPULSE_API_KEY']));
}

/**
 * Yalnızca HTTP katmanı için gereken ayarlar (anahtar + adres).
 * E-posta göndermeyen çağrılar (addressbook, CRM, push) gönderici istemez.
 */
export function loadHttpConfig(options: LoadConfigOptions = {}): SendPulseHttpConfig {
  const env = options.env ?? process.env;

  const apiKey = readVar(env, ['SENDPULSE_API_KEY']);
  if (!apiKey) {
    throw new ConfigError(
      'SENDPULSE_API_KEY tanımlı değil — SendPulse panelinden (Settings -> API) anahtar üretip ortam değişkeni olarak tanımlayın. Anahtar asla kaynak kodda tutulmaz.'
    );
  }

  return {
    apiKey,
    baseUrl: resolveBaseUrl(env),
    timeoutMs: resolveTimeout(options),
    userAgent: options.userAgent ?? DEFAULT_USER_AGENT,
  };
}

/** E-posta gönderimi için tam yapılandırma (gönderici adresi zorunlu). */
export function loadConfig(options: LoadConfigOptions = {}): SendPulseConfig {
  const env = options.env ?? process.env;
  const http = loadHttpConfig(options);

  const rawFromEmail = readVar(env, FROM_EMAIL_KEYS);
  if (!rawFromEmail) {
    throw new ConfigError(
      'SENDPULSE_API_FROM_EMAIL (veya SMTP_FROM_EMAIL / SMTP_FROM) tanımlı değil — doğrulanmış, aktif bir gönderici olmalıdır.'
    );
  }
  const fromEmail = normalizeAddress(rawFromEmail);
  if (!EMAIL_REGEX.test(fromEmail) || /[\r\n]/.test(fromEmail)) {
    throw new ConfigError(`SENDPULSE_API_FROM_EMAIL geçerli bir e-posta adresi değil: "${rawFromEmail}"`);
  }
  const fromName = readVar(env, FROM_NAME_KEYS);

  return {
    ...http,
    fromEmail,
    ...(fromName ? { fromName } : {}),
  };
}

/** Sırrı loglanabilir biçimde maskeler: ilk 10 + son 4 karakter. */
export function maskSecret(secret: string): string {
  if (!secret) return '(boş)';
  if (secret.length <= 14) return '*'.repeat(secret.length);
  return `${secret.slice(0, 10)}…${secret.slice(-4)}`;
}
