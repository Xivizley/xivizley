// ============================================================
// XIVIZLEY — Export-Time Secret Generation
// lib/generators/secrets.ts
// ============================================================
//
// Amaç: katalogdaki `secret: true` değişkenler için KATALOGDA SAKLANAN zayıf
// varsayılan parolaları (ör. "Admin123!", "wp_password123") export anında
// kriptografik olarak güçlü, her üretimde farklı değerlerle değiştirmek.
//
// Sözleşme:
//   - `.env` dosyasında gerçek rastgele değer yazılır (envGenerator).
//   - `docker-compose.yml` içinde literal sır YAZILMAZ; `${KEY:?mesaj}`
//     referansı yazılır (composeGenerator) ve değer `.env`'den okunur.
//   Böylece compose + .env çıktıları her zaman birbiriyle tutarlıdır.
//   - Kullanıcı arayüzden açıkça bir değer girdiyse (envOverrides) dokunulmaz.
//
// Üretilen değer `base64url` alfabesindedir (A-Z a-z 0-9 - _): `.env`,
// YAML ve `postgresql://user:pass@host` URL'lerinde kaçış gerektirmez.

import crypto from 'crypto';

/** Dışarıdan alınması gereken kimlik bilgileri — asla rastgele üretilmez. */
const EXTERNAL_CREDENTIAL_PATTERN =
  /(LICENSE|AUTHKEY|AUTH_KEY|CLIENT_ID|CLIENT_SECRET|API_KEY|APIKEY|ACCESS_KEY|SECRET_KEY|SMTP|OAUTH|STEAM|WEBHOOK)/i;

/** Servisin kendi ürettiği sırlar — varsayılan zayıfsa rastgele üretilir. */
const SELF_ISSUED_SECRET_PATTERN = /(password|passwd|_pass$|^pass$|secret|token|rcon)/i;

/** `scheme://user:password@host` biçimindeki kimlik bilgisi içeren URL'ler. */
const CREDENTIAL_URL_PATTERN = /^[a-z][a-z0-9+.-]*:\/\/[^:\s/@]+:[^@\s]+@/i;

/** base64url → 24 bayt ≈ 32 karakter; URL ve .env içinde güvenli. */
export function generateSecret(bytes = 24): string {
  // Tarayıcıdaki Buffer polyfill 'base64url' kodlamasını tanımıyor
  // (TypeError: Unknown encoding: base64url). Bu yüzden base64'ten elle çeviriyoruz.
  return crypto
    .randomBytes(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function isCredentialUrl(value: string): boolean {
  return CREDENTIAL_URL_PATTERN.test(value);
}

/**
 * Bu env değişkeni için rastgele sır üretilmeli mi?
 *
 * @param key          env değişkeni adı (ör. POSTGRES_PASSWORD)
 * @param value        katalogda tanımlı varsayılan değer
 * @param flaggedSecret katalogda `secret: true` işaretli mi
 */
export function shouldGenerateSecret(key: string, value: string, flaggedSecret: boolean): boolean {
  if (isCredentialUrl(value)) return true;
  if (!flaggedSecret) return false;
  if (EXTERNAL_CREDENTIAL_PATTERN.test(key)) return false;
  return SELF_ISSUED_SECRET_PATTERN.test(key);
}

/**
 * Rastgele sır üretir. Değer kimlik bilgisi içeren bir URL ise yalnızca
 * parola bölümü değiştirilir (kullanıcı/host/veritabanı korunur).
 */
export function withGeneratedSecret(value: string): string {
  if (isCredentialUrl(value)) {
    return value.replace(
      /^([a-z][a-z0-9+.-]*:\/\/[^:\s/@]+:)[^@\s]+(@)/i,
      (_match, prefix: string, suffix: string) => `${prefix}${generateSecret()}${suffix}`
    );
  }
  return generateSecret();
}

/**
 * `.env` tek bir isim alanı paylaşır: her servis kendi `${SERVICE_KEY}` değişkenini
 * alır (ör. UMAMI_DATABASE_URL), böylece iki servisin aynı anahtarı (DATABASE_URL)
 * kullanması birbirinin değerini ezmez. Container içindeki env adı değişmez.
 */
export function serviceSecretKey(serviceName: string, key: string): string {
  const scope = serviceName
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!scope) return key;
  // Anahtar zaten servis adıyla önekli ise (POSTGRES_PASSWORD) iki kez öneklenmez.
  if (key.toUpperCase().startsWith(`${scope}_`)) return key;
  return `${scope}_${key}`;
}

/**
 * docker-compose içinde kullanılacak env referansı.
 * Değişken `.env` içinde yoksa `docker compose up` açıklayıcı hatayla durur
 * (fail-closed: literal zaafiyetli parola ile ayağa kalkmaz).
 */
export function envVarReference(refName: string): string {
  return `\${${refName}:?${refName} .env dosyasinda tanimlanmali}`;
}

/**
 * Tek dosyaya (ör. K8s Secret manifesti) gömülen değer için karar verir:
 * kullanıcı açıkça değer verdiyse aynen korunur; katalog varsayılanı zayıf
 * sır ise rastgele güçlü değer üretilir.
 */
export function exportSecretValue(
  key: string,
  value: string,
  flaggedSecret: boolean,
  explicitValue: boolean
): string {
  if (explicitValue) return value;
  return shouldGenerateSecret(key, value, flaggedSecret) ? withGeneratedSecret(value) : value;
}
