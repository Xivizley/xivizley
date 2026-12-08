// ============================================================
// XIVIZLEY — BIMI yardımcıları (saf, yan etkisiz)
// lib/bimi.ts
// ============================================================
// Gmail, gönderici profil resmini (logo) yalnızca BIMI + VMC ile gösterir;
// Gravatar veya kişi fotoğrafı kullanmaz. Buradaki kontroller, "sessizce
// görünmeyen logo" durumunu yakalar: SVG Tiny PS kuralları ve kayıt ayrıştırma.

export const MAX_BIMI_SVG_BYTES = 32 * 1024;

export interface SvgInspection {
  problems: string[];
  warnings: string[];
}

/** SVG Tiny PS kurallarına uygunluk denetimi. */
export function inspectBimiSvg(svg: string): SvgInspection {
  const problems: string[] = [];
  const warnings: string[] = [];

  if (!/baseProfile\s*=\s*["']tiny-ps["']/i.test(svg)) {
    problems.push('baseProfile="tiny-ps" eksik (SVG Tiny PS zorunlu).');
  }
  if (!/<title>[\s\S]*\S[\s\S]*<\/title>/i.test(svg)) {
    problems.push('<title> eksik (BIMI zorunlu kılar).');
  }
  if (/<script[\s>]/i.test(svg)) problems.push('<script> içeriyor (yasak).');
  if (/<image[\s>]/i.test(svg)) problems.push('<image> içeriyor (harici raster yasak).');
  if (/<foreignObject[\s>]/i.test(svg)) problems.push('<foreignObject> içeriyor (yasak).');
  if (/(?:href|src)\s*=\s*["']https?:/i.test(svg)) problems.push('Harici kaynak referansı var (yasak).');

  const viewBox = svg.match(/viewBox\s*=\s*["']([^"']+)["']/i)?.[1];
  const size = svg.match(/\bwidth\s*=\s*["'](\d+)(?:px)?["'][^>]*\bheight\s*=\s*["'](\d+)(?:px)?["']/i);
  if (viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] !== parts[3]) {
      problems.push(`viewBox kare olmalı (şu an ${parts[2]}x${parts[3]}).`);
    }
  } else if (size && size[1] !== size[2]) {
    problems.push(`Logo kare olmalı (şu an ${size[1]}x${size[2]}).`);
  } else if (!size) {
    problems.push('viewBox veya width/height bulunamadı.');
  }

  if (/<text[\s>]/i.test(svg)) {
    warnings.push('<text> var; font bulunmayan istemcilerde bozulmaması için path önerilir.');
  }
  if (/Gradient/i.test(svg)) {
    warnings.push('Gradient var; küçük avatar boyutunda düz renkler daha okunur.');
  }
  if (Buffer.byteLength(svg, 'utf8') > MAX_BIMI_SVG_BYTES) {
    problems.push(`SVG ${MAX_BIMI_SVG_BYTES / 1024} KB sınırını aşıyor.`);
  }

  return { problems, warnings };
}

/** `v=BIMI1; l=...; a=...` kaydını ayrıştırır (anahtar adları büyük/küçük harf duyarsız). */
export function parseBimiRecord(txt: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of txt.split(';')) {
    const [rawKey, ...rest] = part.split('=');
    const key = rawKey?.trim().toLowerCase();
    if (!key) continue;
    out[key] = rest.join('=').trim();
  }
  return out;
}

/** DMARC kaydı BIMI ön koşulunu (enforcement + pct=100) sağlıyor mu? */
export function isDmarcEnforced(dmarc: string): boolean {
  const tags = parseBimiRecord(dmarc.trim().replace(/^v=DMARC1;?/i, 'v=DMARC1;'));
  const policy = (tags.p || '').toLowerCase();
  const pct = tags.pct === undefined ? 100 : Number(tags.pct);
  return (policy === 'quarantine' || policy === 'reject') && pct === 100;
}
