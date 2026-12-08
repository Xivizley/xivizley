#!/usr/bin/env node
// ============================================================
// XIVIZLEY — Affiliate Performance Report
// scripts/affiliate-report.mjs
//
// Ortaklara gönderilecek aylık tıklama raporunu üretir.
//
// Kullanım:
//   AFF_STATS_TOKEN=... node scripts/affiliate-report.mjs --days 30
//   node scripts/affiliate-report.mjs --days 30 --token ... --out reports/aff.md
// ============================================================

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const days = Number(arg('days', '30'));
const url = arg('url', 'https://xivizley.com.tr');
const token = arg('token', process.env.AFF_STATS_TOKEN || '');
const out = arg('out', `reports/affiliate-${new Date().toISOString().slice(0, 10)}.md`);

const PARTNER_NAMES = { oweb: 'OWEB (oweb.net.tr)', hosting: 'Hosting.com.tr' };

if (!token) {
  console.error('HATA: AFF_STATS_TOKEN gerekli (--token veya ortam değişkeni).');
  process.exit(1);
}

const endpoint = `${url.replace(/\/$/, '')}/api/aff/stats?days=${days}&token=${encodeURIComponent(token)}`;
const res = await fetch(endpoint);

if (!res.ok) {
  console.error(`HATA: ${res.status} — ${await res.text()}`);
  process.exit(1);
}

const data = await res.json();
const pct = (part, total) => (total > 0 ? `%${((part / total) * 100).toFixed(1)}` : '—');

const totalClicks = data.totals.reduce((s, r) => s + r.clicks, 0);
const totalVisitors = data.totals.reduce((s, r) => s + r.visitors, 0);

const lines = [];
lines.push(`# XIVIZLEY — Aylık Trafik & Affiliate Raporu`);
lines.push('');
lines.push(`**Dönem:** son ${data.days} gün · **Oluşturma:** ${new Date().toISOString().slice(0, 10)}`);
lines.push('');

const views = data.traffic?.totals?.views ?? 0;
const visitors = data.traffic?.totals?.visitors ?? 0;
const ctr = views > 0 ? ((totalClicks / views) * 100).toFixed(2) : '—';

lines.push('## Özet');
lines.push('');
lines.push('| Metrik | Değer |');
lines.push('| --- | ---: |');
lines.push(`| Sayfa görüntüleme | ${views} |`);
lines.push(`| Tekil ziyaretçi | ${visitors} |`);
lines.push(`| Affiliate tıklaması | ${totalClicks} |`);
lines.push(`| Tıklama / görüntüleme | ${ctr === '—' ? '—' : `%${ctr}`} |`);
lines.push('');

lines.push(`**Toplam yönlendirme:** ${totalClicks} tıklama · ${totalVisitors} tekil ziyaretçi`);
lines.push('');
lines.push('Tüm tıklamalar `utm_source=xivizley&utm_medium=affiliate` etiketiyle gönderilir;');
lines.push('kendi panelinizde "xivizley" kaynağı olarak görünür.');
lines.push('');

lines.push('## Ortak bazında');
lines.push('');
lines.push('| Ortak | Tıklama | Tekil | Pay |');
lines.push('| --- | ---: | ---: | ---: |');
for (const row of data.totals) {
  lines.push(`| ${PARTNER_NAMES[row.partner] || row.partner} | ${row.clicks} | ${row.visitors} | ${pct(row.clicks, totalClicks)} |`);
}
if (data.totals.length === 0) lines.push('| — | 0 | 0 | — |');
lines.push('');

lines.push('## Yerleşim bazında');
lines.push('');
lines.push('| Yerleşim | Ortak | Tıklama | Tekil |');
lines.push('| --- | --- | ---: | ---: |');
for (const row of data.byPlacement) {
  lines.push(`| \`${row.placement}\` | ${PARTNER_NAMES[row.partner] || row.partner} | ${row.clicks} | ${row.visitors} |`);
}
if (data.byPlacement.length === 0) lines.push('| — | — | 0 | 0 |');
lines.push('');

lines.push('## En çok tıklanan sayfalar');
lines.push('');
lines.push('| Sayfa | Tıklama |');
lines.push('| --- | ---: |');
for (const row of data.byPage.slice(0, 10)) lines.push(`| \`${row.page}\` | ${row.clicks} |`);
if (data.byPage.length === 0) lines.push('| — | 0 |');
lines.push('');

if (data.traffic) {
  lines.push('## En çok görüntülenen sayfalar');
  lines.push('');
  lines.push('| Sayfa | Görüntüleme | Tekil |');
  lines.push('| --- | ---: | ---: |');
  for (const row of data.traffic.topPages.slice(0, 10)) {
    lines.push(`| \`${row.path}\` | ${row.views} | ${row.visitors} |`);
  }
  if (data.traffic.topPages.length === 0) lines.push('| — | 0 | 0 |');
  lines.push('');

  lines.push('## Trafik kaynakları');
  lines.push('');
  lines.push('| Kaynak | Görüntüleme |');
  lines.push('| --- | ---: |');
  for (const row of data.traffic.referrers.slice(0, 10)) {
    lines.push(`| ${row.referrer} | ${row.views} |`);
  }
  if (data.traffic.referrers.length === 0) lines.push('| — | 0 |');
  lines.push('');
}

lines.push('## Günlük dağılım');
lines.push('');
lines.push('| Gün | Ortak | Tıklama |');
lines.push('| --- | --- | ---: |');
for (const row of data.daily) {
  lines.push(`| ${row.day} | ${PARTNER_NAMES[row.partner] || row.partner} | ${row.clicks} |`);
}
if (data.daily.length === 0) lines.push('| — | — | 0 |');
lines.push('');
lines.push('---');
lines.push('');
lines.push('_Veriler XIVIZLEY sunucusunda tutulur; kişisel veri saklanmaz, ziyaretçiler günlük tuzlu hash ile tekilleştirilir._');

const markdown = lines.join('\n');
const target = resolve(process.cwd(), out);
await mkdir(dirname(target), { recursive: true });
await writeFile(target, markdown, 'utf8');

console.log(markdown);
console.log(`\n→ Yazıldı: ${target}`);
