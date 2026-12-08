// ============================================================
// XIVIZLEY — Bülten abonelikten çıkma (stateless HMAC token)
// lib/unsubscribe.ts
// ============================================================
// Neden: "abonelikten çıkmak için bu e-postayı yanıtlayın" yöntemi otomatik
// değildi. Gmail/Yahoo toplu gönderici kuralları `List-Unsubscribe` ve
// `List-Unsubscribe-Post: List-Unsubscribe=One-Click` başlığını ister;
// kullanıcı bu yolu bulamazsa "Spam"e basıyor ve gönderici itibarı düşüyor.
//
// Token veritabanı gerektirmez: normalize e-posta + HMAC-SHA256 imzası.
// Sır `NEWSLETTER_UNSUBSCRIBE_SECRET` (yoksa `NEXTAUTH_SECRET`) üzerinden gelir.
// Sır tanımlı değilse özellik sessizce kapanır: başlık gönderilmez, uydurma
// bağlantı üretilmez.

import { createHmac, timingSafeEqual } from 'node:crypto';

export type UnsubscribeEnv = Record<string, string | undefined>;

const DEFAULT_SITE_URL = 'https://xivizley.com.tr';
const MIN_SECRET_LENGTH = 16;
const SIGNATURE_LENGTH = 32;

/** Site kökü — sonda eğik çizgi olmadan. */
export function resolveSiteUrl(env: UnsubscribeEnv = process.env): string {
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL;
  return raw.replace(/\/+$/, '');
}

/** İmza sırrı; tanımsız veya çok kısaysa `null` (özellik kapalı). */
export function resolveUnsubscribeSecret(env: UnsubscribeEnv = process.env): string | null {
  const secret = env.NEWSLETTER_UNSUBSCRIBE_SECRET?.trim() || env.NEXTAUTH_SECRET?.trim();
  return secret && secret.length >= MIN_SECRET_LENGTH ? secret : null;
}

/** Çıkış mailto'sunda kullanılan gönderici adresi (lib/email ile aynı öncelik). */
export function resolveMailtoAddress(env: UnsubscribeEnv = process.env): string {
  const raw =
    env.SENDPULSE_API_FROM_EMAIL || env.SMTP_FROM_EMAIL || env.SMTP_FROM || 'destek@xivizley.com.tr';
  return raw.match(/<([^<>]+)>/)?.[1]?.trim() || raw.trim();
}

/** E-posta karşılaştırması her zaman küçük harf üzerinden yapılır. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url').slice(0, SIGNATURE_LENGTH);
}

/** `base64url(email).imza` üretir; sır yoksa `null`. */
export function createUnsubscribeToken(
  email: string,
  env: UnsubscribeEnv = process.env
): string | null {
  const secret = resolveUnsubscribeSecret(env);
  const normalized = normalizeEmail(email);
  if (!secret || !normalized) return null;
  const payload = Buffer.from(normalized, 'utf8').toString('base64url');
  return `${payload}.${sign(normalized, secret)}`;
}

/** Token'ı doğrular; geçerliyse normalize edilmiş e-postayı döner. */
export function verifyUnsubscribeToken(
  token: string | null | undefined,
  env: UnsubscribeEnv = process.env
): string | null {
  const secret = resolveUnsubscribeSecret(env);
  if (!secret || !token) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  const email = normalizeEmail(Buffer.from(payload, 'base64url').toString('utf8'));
  if (!email) return null;

  const expected = Buffer.from(sign(email, secret));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return email;
}

/** Tek tıkla çıkış bağlantısı; sır yoksa `null`. */
export function buildUnsubscribeUrl(
  email: string,
  env: UnsubscribeEnv = process.env
): string | null {
  const token = createUnsubscribeToken(email, env);
  if (!token) return null;
  return `${resolveSiteUrl(env)}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
}

/**
 * `List-Unsubscribe` + `List-Unsubscribe-Post` başlıkları.
 * Sır yoksa boş nesne döner — gönderilen başlıkta çalışmayan bağlantı olmaz.
 */
export function buildUnsubscribeHeaders(
  email: string,
  env: UnsubscribeEnv = process.env
): Record<string, string> {
  const url = buildUnsubscribeUrl(email, env);
  if (!url) return {};
  const mailto = `mailto:${resolveMailtoAddress(env)}?subject=unsubscribe`;
  return {
    'List-Unsubscribe': `<${url}>, <${mailto}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
}
