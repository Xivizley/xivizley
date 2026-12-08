#!/usr/bin/env node
/**
 * ============================================================
 * XIVIZLEY — SendPulse API doğrulama aracı
 * scripts/sendpulse-check.mts
 *
 * Kullanım (env `.env.local`'den `--env-file-if-exists` ile yüklenir):
 *   npm run verify:sendpulse                          → GET /user/info
 *   npm run verify:sendpulse -- --send a@b.com        → + POST /smtp/emails
 *   npm run verify:sendpulse -- --dry-run a@b.com     → payload'ı yazdırır, istek atmaz
 *   npm run verify:sendpulse -- --status <mesajId>    → GET /smtp/emails/{id} teslim durumu
 * ============================================================
 */
import {
  buildEmailPayload,
  createSendPulseClient,
  loadConfig,
  maskSecret,
  SendPulseApiError,
} from '../lib/sendpulse-api/index';

const args = process.argv.slice(2);

function flagValue(name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const value = args[index + 1];
  return value && !value.startsWith('--') ? value : undefined;
}

async function main(): Promise<void> {
  const sendTo = flagValue('--send') ?? flagValue('--to');
  const dryRun = args.includes('--dry-run') || args[0] === '--dry-run';
  const recipient = dryRun ? (sendTo ?? args[1]) : sendTo;
  const statusId = flagValue('--status');

  const config = loadConfig();
  console.log(
    `Anahtar: ${maskSecret(config.apiKey)} · Gönderici: ${config.fromEmail} · API: ${config.baseUrl}`
  );

  const client = createSendPulseClient({ config });

  const auth = await client.verifyAuth();
  const accountId = auth.account.id ?? '?';
  const accountName = typeof auth.account.name === 'string' ? auth.account.name : '?';
  console.log(`✓ Kimlik doğrulandı (HTTP ${auth.status}) — hesap: ${accountId} / ${accountName}`);

  if (statusId) {
    const { status, raw } = await client.http.request(`/smtp/emails/${encodeURIComponent(statusId)}`);
    const data = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const pickup = (key: string): string =>
      typeof data[key] === 'string' || typeof data[key] === 'number' ? String(data[key]) : '—';
    console.log(`✓ Durum sorgusu (HTTP ${status}) — ${statusId}`);
    console.log(`  Alıcı    : ${pickup('recipient')}`);
    console.log(`  Konu     : ${pickup('subject')}`);
    console.log(`  Tarih    : ${pickup('send_date')}`);
    console.log(
      `  Teslim   : ${pickup('smtp_answer_code')} ${pickup('smtp_answer_code_explain')} (${pickup('smtp_answer_subcode')})`
    );
    if (typeof data.smtp_answer_data === 'string') console.log(`  Sunucu   : ${data.smtp_answer_data}`);
    console.log('ℹ  "Delivered" = alıcı sunucusu kabul etti; gelen kutusu/spam filtresi sonradan reddedebilir.');
    return;
  }

  if (!recipient) {
    console.log('ℹ  E-posta göndermek için: npm run verify:sendpulse -- --send sizin@adresiniz');
    return;
  }

  const message = {
    to: recipient,
    subject: 'XIVIZLEY — SendPulse API testi',
    html: '<p>Bu mesaj <strong>SendPulse REST API</strong> (Bearer anahtar) üzerinden gönderildi.</p>',
  };

  if (dryRun) {
    console.log(JSON.stringify(buildEmailPayload(message, config), null, 2));
    console.log('ℹ  dry-run: istek atılmadı.');
    return;
  }

  const result = await client.sendEmail(message);
  console.log(
    `✓ Gönderildi (HTTP ${result.status}${result.id ? `, id: ${result.id}` : ''}) → ${recipient}`
  );
  console.log(
    'ℹ  Not: SMTP Test planında SendPulse konuyu "For development purposes only: " önekiyle gönderir.'
  );
}

main().catch((error: unknown) => {
  if (error instanceof SendPulseApiError) {
    console.error(`✖ ${error.message}`);
    process.exitCode = error.isAuthError ? 3 : 4;
    return;
  }
  console.error(`✖ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
