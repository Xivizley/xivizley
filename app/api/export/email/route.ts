// ============================================================
// XIVIZLEY — Send Architecture & Compose to Email API Route
// app/api/export/email/route.ts
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { sendMail } from '@/lib/email';
import rateLimit from '@/lib/rateLimit';
import { escapeHtml, getClientIp, sanitizeHttpUrl } from '@/lib/security/http';

export const dynamic = 'force-dynamic';

const limiter = rateLimit({
  interval: 10 * 60 * 1000, // 10 minutes
  uniqueTokenPerInterval: 500,
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PAYLOAD_BYTES = 256 * 1024; // 256 KB

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);

    // 1. IP & Rate Limiting (Max 5 export emails per 10 minutes per IP)
    try {
      await limiter.check(5, ip);
    } catch {
      return NextResponse.json(
        { error: 'Çok fazla e-posta gönderim isteği yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.' },
        { status: 429 }
      );
    }

    // 2. Payload size check
    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: 'İstek boyutu izin verilen sınırı aşıyor (Maksimum 256 KB).' },
        { status: 413 }
      );
    }

    const body = await req.json();
    const { email, composeYaml, deployScript, moduleNames, canvasUrl, turnstileToken } = body;

    // 3. Cloudflare Turnstile Verification
    const isProduction = process.env.NODE_ENV === 'production';
    const turnstileSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY?.trim();

    if (isProduction) {
      if (!turnstileSecret) {
        return NextResponse.json(
          { error: 'Sunucu güvenlik yapılandırması eksik (Turnstile anahtarı tanımlanmamış).' },
          { status: 503 }
        );
      }
      if (!turnstileToken || typeof turnstileToken !== 'string') {
        return NextResponse.json(
          { error: 'Lütfen güvenlik doğrulamasını (CAPTCHA) tamamlayın.' },
          { status: 400 }
        );
      }
      const { verifyTurnstileToken } = await import('@/lib/turnstile');
      const turnstileResult = await verifyTurnstileToken(turnstileToken, ip);
      if (!turnstileResult.success) {
        return NextResponse.json(
          { error: 'Güvenlik doğrulaması (Turnstile) başarısız oldu.' },
          { status: 400 }
        );
      }
    } else {
      // In development, verify only if token and secret are provided; otherwise skip
      if (turnstileSecret && turnstileToken) {
        const { verifyTurnstileToken } = await import('@/lib/turnstile');
        const turnstileResult = await verifyTurnstileToken(turnstileToken, ip);
        if (!turnstileResult.success) {
          return NextResponse.json(
            { error: 'Güvenlik doğrulaması (Turnstile) başarısız oldu.' },
            { status: 400 }
          );
        }
      }
    }

    // 4. Strict Input Size & Type Validation
    if (!email || typeof email !== 'string' || email.length > 150 || !EMAIL_REGEX.test(email.trim()) || /[\r\n]/.test(email)) {
      return NextResponse.json(
        { error: 'Lütfen geçerli bir e-posta adresi giriniz.' },
        { status: 400 }
      );
    }

    if (!composeYaml || typeof composeYaml !== 'string') {
      return NextResponse.json(
        { error: 'Gönderilecek Docker Compose verisi bulunamadı.' },
        { status: 400 }
      );
    }

    const safeEmail = email.trim();
    const cleanYaml = composeYaml.slice(0, 50000);
    const escapedYaml = cleanYaml
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const safeDeployScript = typeof deployScript === 'string' ? deployScript.slice(0, 50000) : '';
    const safeCanvasUrl = escapeHtml(sanitizeHttpUrl(canvasUrl, 2000));

    const safeModules = Array.isArray(moduleNames)
      ? moduleNames
          .slice(0, 50)
          .filter((m) => typeof m === 'string' && !/[\r\n]/.test(m))
          .map((m) => escapeHtml(m.slice(0, 50)))
      : [];

    const servicesList = safeModules.length > 0
      ? safeModules.map((m: string) => '<span style="display:inline-block; background:#f3f4f6; border:1px solid #d1d5db; color:#1f2937; padding:2px 8px; border-radius:4px; font-size:12px; margin:0 4px 4px 0;">' + m + '</span>').join('')
      : '<span style="color:#6b7280; font-style:italic;">Özel Servisler</span>';

    const html = `
    <!DOCTYPE html>
    <html lang="tr">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
    </head>
    <body style="margin:0;padding:24px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;font-size:15px;line-height:1.6;">
      <div style="max-width:600px;margin:0 auto;">
        <p style="margin:0 0 20px 0;font-size:13px;color:#6b7280;">XIVIZLEY · xivizley.com.tr</p>

        <h1 style="margin:0 0 6px 0;font-size:19px;font-weight:600;color:#111827;line-height:1.35;">Docker Compose mimariniz hazır</h1>
        <p style="margin:0 0 16px 0;font-size:13px;color:#6b7280;">Tasarladığınız homelab konfigürasyonu ve kurulum rehberi</p>

        <p style="margin:0 0 12px 0;">Merhaba,</p>
        <p style="margin:0 0 16px 0;"><strong>XIVIZLEY</strong> üzerinde oluşturduğunuz görsel Docker Compose mimarisini daha sonra kolayca kullanabilmeniz için bu adrese gönderdik.</p>

        <p style="margin:16px 0 6px 0;font-size:13px;font-weight:600;color:#111827;">Mimarideki servisler</p>
        <p style="margin:0 0 16px 0;">${servicesList}</p>

        ${safeDeployScript ? `
        <p style="margin:16px 0 6px 0;font-size:13px;font-weight:600;color:#111827;">Kurulum scripti (deploy.sh)</p>
        <p style="margin:0 0 6px 0;font-size:13px;color:#4b5563;">Sunucunuzda <code style="background:#f3f4f6;padding:1px 4px;border-radius:3px;font-size:12px;">chmod +x deploy.sh &amp;&amp; ./deploy.sh</code> ile pre-flight ve port çakışma denetimini otomatik yapabilirsiniz.</p>
        <pre style="margin:0 0 16px 0;padding:12px;background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.5;color:#111827;overflow-x:auto;">${safeDeployScript.slice(0, 4000).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
        ` : ''}

        <p style="margin:16px 0 6px 0;font-size:13px;font-weight:600;color:#111827;">docker-compose.yml</p>
        <pre style="margin:0 0 16px 0;padding:12px;background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.5;color:#111827;overflow-x:auto;">${escapedYaml}</pre>

        <p style="margin:0 0 12px 0;">
          ${safeCanvasUrl ? `Tuvali yeniden açmak için: <a href="${safeCanvasUrl}" style="color:#0b5ed7;">${safeCanvasUrl}</a><br>` : ''}
          Kurulum veya port çakışması sorusunda Telegram asistanı: <a href="https://t.me/xivizley_destek_bot" style="color:#0b5ed7;">@xivizley_destek_bot</a>
        </p>

        <p style="margin:0 0 12px 0;">Bu e-postayı yanıtlayarak doğrudan bana yazabilirsiniz.</p>

        <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0 14px 0;">
        <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
          Bu e-posta, <a href="https://xivizley.com.tr" style="color:#0b5ed7;">xivizley.com.tr</a> üzerinde mimarinizi e-postaya gönder seçeneğini kullandığınız için gönderildi.<br>
          © ${new Date().getFullYear()} XIVIZLEY
        </p>
      </div>
    </body>
    </html>
    `;

    const countLabel = safeModules.length > 0 ? ` (${safeModules.length} servis)` : '';
    const subject = `Docker Compose mimariniz hazır${countLabel} — XIVIZLEY`;

    // Düz metin eşi: HTML-only gövdeler spam skorunu yükseltir (bkz. doküman 4.9).
    const text = [
      'XIVIZLEY — Docker Compose mimariniz hazır',
      '',
      'Merhaba,',
      '',
      'XIVIZLEY üzerinde oluşturduğunuz görsel Docker Compose mimarisini daha sonra kolayca kullanabilmeniz için bu adrese gönderdik.',
      '',
      safeModules.length > 0 ? `Mimarideki servisler: ${safeModules.join(', ')}` : 'Servisler: Özel Servisler',
      '',
      'docker-compose.yml:',
      '',
      cleanYaml,
      ...(safeDeployScript ? ['', 'deploy.sh:', '', safeDeployScript.slice(0, 4000)] : []),
      ...(safeCanvasUrl ? ['', `Tuvali yeniden aç: ${safeCanvasUrl}`] : []),
      '',
      'Kurulum veya port çakışması sorusunda Telegram asistanı: https://t.me/xivizley_destek_bot',
      'Bu e-postayı yanıtlayarak doğrudan bana yazabilirsiniz.',
      '',
      '---',
      `Bu e-posta, xivizley.com.tr üzerinde mimarinizi e-postaya gönder seçeneğini kullandığınız için gönderildi.`,
      `© ${new Date().getFullYear()} XIVIZLEY`,
    ].join('\n');

    const result = await sendMail({ to: safeEmail, subject, html, text });

    if (!result.success) {
      return NextResponse.json(
        { error: `E-posta gönderilirken hata oluştu: ${result.error}` },
        { status: 500 }
      );
    }

    // CRM kaydı: yanıttan ÖNCE beklenir (fire-and-forget Vercel'de kayboluyordu).
    const { addSubscriberToSendPulse, createCrmDeal } = await import('@/lib/sendpulse');
    const [subscriber, deal] = await Promise.all([
      addSubscriberToSendPulse(safeEmail),
      createCrmDeal(`Mimari Talebi: ${safeEmail} (${safeModules.length} Servis)`),
    ]);
    if (!subscriber.success) {
      console.error('[SendPulse Book Error]:', subscriber.error ?? 'bilinmeyen hata');
    }
    if (!deal.success) {
      console.error('[SendPulse CRM Deal Error]:', deal.error ?? 'bilinmeyen hata');
    }

    return NextResponse.json({
      success: true,
      subscriber: subscriber.success ? 'saved' : 'failed',
      message: 'docker-compose.yml ve kurulum rehberiniz e-posta adresinize gönderildi. Gelen kutunuzu kontrol edin.',
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Sunucu hatası';
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
