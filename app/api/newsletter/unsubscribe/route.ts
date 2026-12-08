// ============================================================
// XIVIZLEY — Bülten abonelikten çıkma endpoint'i
// app/api/newsletter/unsubscribe/route.ts
// ============================================================
// GET  → onay sayfası (e-posta istemcilerinin bağlantı ön yüklemesi kimseyi
//        yanlışlıkla çıkarmasın diye tek başına işlem yapmaz).
// POST → asıl çıkış. RFC 8058 "one-click" istemcileri gövdeye
//        `List-Unsubscribe=One-Click` yazıp aynı URL'e POST atar; token
//        sorgu dizesinde olduğu için gövde okunmaz.

import { NextRequest, NextResponse } from 'next/server';
import { verifyUnsubscribeToken } from '@/lib/unsubscribe';

export const dynamic = 'force-dynamic';

function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) return '***';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const visible = local.slice(0, 1);
  return `${visible}${'*'.repeat(Math.max(local.length - 1, 1))}@${domain}`;
}

function page(status: number, title: string, message: string, token?: string): NextResponse {
  const form = token
    ? `<form method="POST" style="margin-top:20px;">
         <button type="submit" style="background:#111827;color:#ffffff;border:0;border-radius:6px;padding:10px 18px;font-size:14px;cursor:pointer;">Aboneliğimi sonlandır</button>
       </form>`
    : '';
  const html = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${title} — XIVIZLEY</title>
</head>
<body style="margin:0;padding:40px 20px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;font-size:15px;line-height:1.6;">
  <div style="max-width:480px;margin:0 auto;">
    <p style="margin:0 0 24px 0;font-size:13px;color:#6b7280;">XIVIZLEY · xivizley.com.tr</p>
    <h1 style="margin:0 0 12px 0;font-size:19px;font-weight:600;color:#111827;">${title}</h1>
    <p style="margin:0;">${message}</p>
    ${form}
    <p style="margin:24px 0 0 0;font-size:12px;color:#6b7280;">Yanlışlıkla geldiyseniz bu sayfayı kapatabilirsiniz — onaylamadığınız sürece aboneliğiniz devam eder.</p>
  </div>
</body>
</html>`;
  return new NextResponse(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token');
  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return page(
      400,
      'Bağlantı geçersiz',
      'Bu abonelikten çıkma bağlantısı doğrulanamadı. Bağlantı eksik kopyalanmış olabilir; e-postadaki bağlantıya tekrar tıklayın.'
    );
  }
  return page(
    200,
    'Aboneliği sonlandır',
    `<strong>${maskEmail(email)}</strong> adresini XIVIZLEY bülteninden çıkarmak üzeresiniz.`,
    token ?? undefined
  );
}

export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token');
  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return page(400, 'Bağlantı geçersiz', 'Bu abonelikten çıkma bağlantısı doğrulanamadı.');
  }

  const { removeSubscriberFromSendPulse } = await import('@/lib/sendpulse');
  const result = await removeSubscriberFromSendPulse(email);
  if (!result.success) {
    // One-click istemcileri 2xx bekler; yine de sunucu tarafında hata görünür olsun.
    console.error('[Unsubscribe] SendPulse kaydı silinemedi:', result.error ?? 'bilinmeyen hata');
    return page(
      502,
      'Şu anda tamamlanamadı',
      'Aboneliğiniz bu an itibarıyla sonlandırılamadı. Lütfen birkaç dakika sonra tekrar deneyin veya bu e-postayı yanıtlayın.'
    );
  }

  return page(
    200,
    'Aboneliğiniz sonlandırıldı',
    `<strong>${maskEmail(email)}</strong> adresi bülten listesinden çıkarıldı. Bundan sonra bülten e-postası gönderilmeyecek.`
  );
}
