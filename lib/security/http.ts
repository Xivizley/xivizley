// ============================================================
// XIVIZLEY — Shared HTTP Security & Sanitization Utilities
// lib/security/http.ts
// ============================================================

/**
 * Resolves the trusted client IP without trusting spoofable client headers.
 * - `cf-connecting-ip` is only trusted when `cf-ray` is present (Cloudflare Edge).
 * - Otherwise uses platform-injected `x-real-ip` or `x-vercel-forwarded-for`.
 */
export function getClientIp(req: Request): string {
  const hasCloudflareRay = Boolean(req.headers.get('cf-ray')?.trim());
  if (hasCloudflareRay) {
    const cfIp = req.headers.get('cf-connecting-ip')?.trim();
    if (cfIp) return cfIp;
  }

  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const vercelForwarded = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelForwarded) return vercelForwarded;

  return '127.0.0.1';
}

/**
 * Escapes HTML/XML special characters to prevent XSS and attribute breakouts.
 */
export function escapeHtml(str: string): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validates an HTTP(S) URL for safe inclusion in links/emails.
 * Rejects javascript:, data:, control characters, and malformed URLs.
 */
export function sanitizeHttpUrl(rawUrl: unknown, maxLength = 2000): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > maxLength || /[\r\n\t\x00-\x1f\x7f]/.test(trimmed)) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}
