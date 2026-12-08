import nodemailer from 'nodemailer';
import { ConfigError, createSendPulseClient, hasSendPulseApiKey, SendPulseApiError, type EnvLike } from './sendpulse-api';
import { buildUnsubscribeHeaders, buildUnsubscribeUrl } from './unsubscribe';

const rawHost = process.env.SMTP_HOST;
const SMTP_HOST = rawHost || '';
const SMTP_PORT = Number(process.env.SMTP_PORT) || 465;
const rawUser = process.env.SMTP_USER;
const SMTP_USER = rawUser || '';
const rawPass = process.env.SMTP_PASS;
const SMTP_PASS = rawPass || '';

/**
 * Gönderici başlığı — API yolu (`SENDPULSE_API_FROM_EMAIL`) ile SMTP yedeği
 * **aynı** adresi kullanmalı: iki farklı adres itibarı ikiye böler ve DMARC
 * hizalamasını zayıflatır (Gmail "Tanıtımlar" sınıflandırmasını da etkiler).
 * `"Marka" <adres>` biçimi düz adrese indirgenir; env çağrı anında okunur.
 */
function resolveSenderHeader(): string {
  const { name, address } = resolveSender();
  return `"${name}" <${address}>`;
}

/** Gönderici adresi (SMTP yedek yolunun `replyTo` varsayılanı da bunu kullanır). */
export function resolveSenderAddress(): string {
  return resolveSender().address;
}

let senderFallbackWarned = false;

/** Env'den gönderici adı + adresi (öncelik: SENDPULSE_API_* → SMTP_FROM*). */
export function resolveSender(): { name: string; address: string } {
  const configuredEmail =
    process.env.SENDPULSE_API_FROM_EMAIL || process.env.SMTP_FROM_EMAIL || process.env.SMTP_FROM;
  if (!configuredEmail && !senderFallbackWarned) {
    senderFallbackWarned = true;
    console.warn(
      '[EMAIL CONFIG] Gönderici adresi env üzerinden tanımlı değil (SENDPULSE_API_FROM_EMAIL / ' +
        'SMTP_FROM_EMAIL / SMTP_FROM). Varsayılan "destek@xivizley.com.tr" kullanılıyor; farklı bir ' +
        'adresten gönderim itibarı böler ve DMARC hizalamasını zayıflatır.'
    );
  }
  const rawEmail = configuredEmail || 'destek@xivizley.com.tr';
  const address = rawEmail.match(/<([^<>]+)>/)?.[1]?.trim() || rawEmail.trim();
  const name = process.env.SENDPULSE_API_FROM_NAME || process.env.SMTP_FROM_NAME || 'XIVIZLEY';
  return { name, address };
}


export const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_PORT === 465,
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASS,
  },
  tls: {
    rejectUnauthorized: process.env.SMTP_TLS_INSECURE === 'true' ? false : true,
  },
});

/**
 * Escapes HTML characters to prevent HTML / XSS / Phishing injection in email clients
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
 * Strips carriage return and newline characters to prevent SMTP / Email Header Injection
 */
export function sanitizeHeader(str: string): string {
  if (!str) return '';
  return String(str).replace(/[\r\n\t]/g, ' ').trim();
}

export interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  /** Yalnızca SMTP yolunda uygulanır (SendPulse API gövdesinde reply-to alanı yok). */
  replyTo?: string;
  /**
   * Ek başlıklar (ör. `List-Unsubscribe`). Hem SendPulse API gövdesine
   * (`email.headers`) hem SMTP yoluna aktarılır; CRLF temizlenir.
   */
  headers?: Record<string, string>;
}

export interface SendMailResult {
  success: boolean;
  /** Hangi taşıyıcı kullanıldı: SendPulse REST API veya SMTP. */
  provider?: 'sendpulse-api' | 'smtp';
  messageId?: string;
  error?: string;
}

function describeSendPulseError(error: unknown): string {
  if (error instanceof SendPulseApiError || error instanceof ConfigError) return error.message;
  return error instanceof Error ? error.message : String(error);
}

/**
 * E-posta gönderimi — önce SendPulse REST API (Bearer anahtar), olmazsa SMTP.
 *
 * Neden API-first: `SMTP_PASS` rotasyonu beklerken bile hoş geldin/bilet
 * e-postaları gitsin. Her iki yol da başarısız olursa sonuç `success: false`
 * ve `error` döner; çağıran route bunu kullanıcıya/loglara yansıtmalıdır.
 */
export async function sendMail({ to, subject, html, text, replyTo, headers }: SendMailOptions): Promise<SendMailResult> {
  const cleanTo = sanitizeHeader(to);
  const cleanSubject = sanitizeHeader(subject);
  const cleanReplyTo = replyTo ? sanitizeHeader(replyTo) : resolveSenderAddress();

  const cleanHeaders: Record<string, string> = {};
  for (const [rawKey, rawValue] of Object.entries(headers ?? {})) {
    const key = sanitizeHeader(rawKey);
    const value = sanitizeHeader(rawValue);
    if (key && value) cleanHeaders[key] = value;
  }
  const hasHeaders = Object.keys(cleanHeaders).length > 0;

  if (hasSendPulseApiKey()) {
    try {
      const client = createSendPulseClient();
      const result = await client.sendEmail({
        to: cleanTo,
        subject: cleanSubject,
        html,
        ...(text ? { text } : {}),
        ...(hasHeaders ? { headers: cleanHeaders } : {}),
      });
      console.log(
        `[EMAIL SUCCESS] SendPulse API → ${cleanTo} (HTTP ${result.status}${result.id ? `, id: ${result.id}` : ''})`
      );
      return { success: true, provider: 'sendpulse-api', ...(result.id ? { messageId: result.id } : {}) };
    } catch (error) {
      const apiError = describeSendPulseError(error);
      // `headers` alanı hesap planında reddedilirse e-posta kaybolmasın:
      // başlıkları düşürüp bir kez daha dene (gövdedeki çıkış bağlantısı kalır).
      if (hasHeaders) {
        try {
          const retryClient = createSendPulseClient();
          const retry = await retryClient.sendEmail({
            to: cleanTo,
            subject: cleanSubject,
            html,
            ...(text ? { text } : {}),
          });
          console.warn(
            `[EMAIL WARN] SendPulse API başlıkları kabul etmedi (${apiError}); başlıksız gönderildi → ${cleanTo}`
          );
          return {
            success: true,
            provider: 'sendpulse-api',
            ...(retry.id ? { messageId: retry.id } : {}),
          };
        } catch {
          /* SMTP yedeği aşağıda devralır */
        }
      }
      console.error(
        `[EMAIL WARN] SendPulse API başarısız (${cleanTo}): ${apiError} — SMTP'ye geri düşülüyor`
      );
    }
  }

  try {
    const info = await transporter.sendMail({
      from: resolveSenderHeader(),
      to: cleanTo,
      subject: cleanSubject,
      html,
      text: text || html.replace(/<[^>]+>/g, ''),
      replyTo: cleanReplyTo,
      ...(hasHeaders ? { headers: cleanHeaders } : {}),
    });
    console.log(`[SMTP SUCCESS] Sent email to ${cleanTo}: ${info.messageId}`);
    return { success: true, provider: 'smtp', messageId: info.messageId };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error(`[EMAIL ERROR] SMTP de başarısız (${cleanTo}):`, errorMsg);
    return { success: false, error: errorMsg };
  }
}


export async function sendTicketConfirmationEmail(email: string, name: string, ticketId: string, subject: string, userMessage: string) {
  const safeName = escapeHtml(name);
  const safeTicketId = escapeHtml(sanitizeHeader(ticketId));
  const safeSubjectHtml = escapeHtml(subject);
  const safeMessageHtml = escapeHtml(userMessage.slice(0, 500));
  const safeSubjectHeader = sanitizeHeader(subject);

  const html = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #08090e; color: #f1f5f9; margin: 0; padding: 24px; }
      .container { max-width: 580px; margin: 0 auto; background: #0e131f; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; }
      .header { background: linear-gradient(135deg, #0284c7, #06b6d4); padding: 28px; text-align: center; }
      .title { color: #ffffff; margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.5px; }
      .badge { display: inline-block; background: rgba(255,255,255,0.2); padding: 4px 12px; border-radius: 20px; font-size: 12px; margin-top: 8px; color: #fff; }
      .content { padding: 28px; font-size: 14px; line-height: 1.6; color: #cbd5e1; }
      .ticket-box { background: #151d30; border: 1px solid #334155; border-radius: 12px; padding: 16px; margin: 20px 0; }
      .ticket-label { font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600; margin-bottom: 4px; }
      .ticket-val { color: #38bdf8; font-family: monospace; font-size: 16px; font-weight: bold; }
      .btn { display: inline-block; background: #0284c7; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 13px; margin-top: 16px; }
      .footer { border-top: 1px solid #1e293b; padding: 20px 28px; font-size: 11px; color: #64748b; text-align: center; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <h1 class="title">XIVIZLEY Destek Talebi Alındı</h1>
        <div class="badge">Bilet #${safeTicketId}</div>
      </div>
      <div class="content">
        <p>Merhaba <strong>${safeName}</strong>,</p>
        <p>Destek talebiniz başarıyla sistemimize kaydedildi. Uzman ekibimiz ve yapay zeka asistanımız konuyu inceleyerek en kısa sürede bu e-posta adresi üzerinden dönüş yapacaktır.</p>
        
        <div class="ticket-box">
          <div class="ticket-label">Talep Numarası</div>
          <div class="ticket-val">#${safeTicketId}</div>
          <div class="ticket-label" style="margin-top: 12px;">Konu</div>
          <div style="color: #f8fafc; font-weight: 600;">${safeSubjectHtml}</div>
          <div class="ticket-label" style="margin-top: 12px;">Mesajınız</div>
          <div style="color: #94a3b8; font-style: italic;">"${safeMessageHtml}${userMessage.length > 500 ? '...' : ''}"</div>
        </div>

        <p>Acil konularda 7/24 Telegram AI Destek Asistanımızla da anında görüşebilirsiniz:</p>
        <p><a href="https://t.me/xivizley_destek_bot" class="btn">Telegram Asistanına Sor ➔</a></p>
      </div>
      <div class="footer">
        © ${new Date().getFullYear()} XIVIZLEY · Açık Kaynak Homelab & Docker Platformu · <a href="https://xivizley.com.tr" style="color: #0ea5e9;">xivizley.com.tr</a>
      </div>
    </div>
  </body>
  </html>
  `;

  return sendMail({
    to: email,
    subject: `[XIVIZLEY Destek #${safeTicketId}] Talebiniz Alındı: ${safeSubjectHeader}`,
    html,
    // Düz metin eşi (HTML-only gövdeler spam skorunu yükseltir).
    text: `XIVIZLEY Destek Talebi Alındı (#${ticketId})

Merhaba ${name},

Destek talebiniz sistemimize kaydedildi. Uzman ekibimiz konuyu inceleyerek en kısa sürede bu adrese dönüş yapacaktır.

Talep numarası: #${ticketId}
Konu: ${subject}
Mesajınız: ${userMessage.slice(0, 500)}${userMessage.length > 500 ? '...' : ''}

Telegram AI destek asistanı (7/24): https://t.me/xivizley_destek_bot
Bu e-postayı yanıtlayarak talebinize ek bilgi ekleyebilirsiniz.

© ${new Date().getFullYear()} XIVIZLEY · xivizley.com.tr`,
  });
}

// ------------------------------------------------------------
// Bülten hoş geldin e-postası
// ------------------------------------------------------------
// Gmail'in "Birincil" / "Tanıtımlar" ayrımı kimlik doğrulamayla değil içerik
// sinyalleriyle belirlenir: gradient hero, büyük CTA butonu, emoji'li konu
// satırı ve "Hemen Başla" gibi ifadeler pazarlama sinyali sayılır. Bu yüzden
// varsayılan şablon `transactional`: düz yazı ağırlıklı, tek sütun, butonsuz.
// Eski görsel şablon `branded` olarak korunur (A/B için).

export type WelcomeEmailVariant = 'transactional' | 'branded';

/** Şablon seçimi — tanınmayan/boş değer güvenli varsayılana (`transactional`) düşer. */
export function resolveWelcomeVariant(env: EnvLike = process.env): WelcomeEmailVariant {
  return env.NEWSLETTER_WELCOME_VARIANT?.trim().toLowerCase() === 'branded' ? 'branded' : 'transactional';
}

export interface WelcomeEmail {
  subject: string;
  html: string;
  text: string;
}

/** Hoş geldin e-postası içeriği — yan etkisiz, test edilebilir. */
/** `unsubscribeUrl` verilirse gövdedeki "yanıtlayın" talimatı tek tıkla bağlantıya dönüşür. */
export function buildWelcomeEmail(
  email: string,
  variant: WelcomeEmailVariant = 'transactional',
  unsubscribeUrl?: string
): WelcomeEmail {
  const safeEmail = escapeHtml(email);
  const year = new Date().getFullYear();
  const unsubscribeText = unsubscribeUrl
    ? `Abonelikten çıkmak için: ${unsubscribeUrl}`
    : 'Abonelikten çıkmak için bu e-postayı "abonelikten çık" konusuyla yanıtlayın.';

  const subject =
    variant === 'branded'
      ? 'XIVIZLEY Topluluğuna Hoş Geldiniz! 🚀 (Görsel Docker & Homelab)'
      : 'Bülten aboneliğiniz onaylandı — XIVIZLEY';

  const text = `XIVIZLEY — Bülten aboneliğiniz onaylandı

Merhaba,

${email} adresi XIVIZLEY bültenine kaydedildi. Bundan sonra yeni Docker Compose şablonları, homelab rehberleri ve sürüm notlarını bu adrese göndereceğim.

Sıklık haftada birden fazla olmayacak; acil bir güvenlik duyurusu dışında ara gönderim yapmıyorum.

Şablonlara göz atabilirsiniz: https://xivizley.com.tr/architect

Bu e-postayı yanıtlayarak bana doğrudan yazabilirsiniz — soruları tek tek okuyorum.

— Alperen

---
Bu e-posta, xivizley.com.tr üzerindeki bülten formunda ${email} adresiyle kayıt olduğunuz için gönderildi.
${unsubscribeText}
© ${year} XIVIZLEY`;

  const html =
    variant === 'branded'
      ? brandedWelcomeHtml(safeEmail, year)
      : transactionalWelcomeHtml(safeEmail, year, unsubscribeUrl);

  return { subject, html, text };
}

/** Bilgilendirme tonlu şablon: tek sütun, sistem fontu, buton/gradient/emoji yok. */
function transactionalWelcomeHtml(safeEmail: string, year: number, unsubscribeUrl?: string): string {
  const unsubscribeHtml = unsubscribeUrl
    ? `Abonelikten çıkmak için: <a href="${escapeHtml(unsubscribeUrl)}" style="color:#0b5ed7;">tek tıkla abonelikten çık</a>.<br>`
    : 'Abonelikten çıkmak için bu e-postayı &quot;abonelikten çık&quot; konusuyla yanıtlayın.<br>';
  return `<!DOCTYPE html>
  <html lang="tr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
  </head>
  <body style="margin:0;padding:24px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;font-size:15px;line-height:1.6;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Kaydınız tamamlandı. Bundan sonra yeni rehberleri e-posta ile alacaksınız.</div>
    <div style="max-width:560px;margin:0 auto;">
      <p style="margin:0 0 24px 0;font-size:13px;color:#6b7280;">XIVIZLEY · xivizley.com.tr</p>

      <h1 style="margin:0 0 16px 0;font-size:19px;font-weight:600;color:#111827;line-height:1.35;">Bülten aboneliğiniz onaylandı</h1>

      <p style="margin:0 0 12px 0;">Merhaba,</p>
      <p style="margin:0 0 12px 0;"><strong>${safeEmail}</strong> adresi XIVIZLEY bültenine kaydedildi. Bundan sonra yeni Docker Compose şablonları, homelab rehberleri ve sürüm notlarını bu adrese göndereceğim.</p>
      <p style="margin:0 0 12px 0;">Sıklık haftada birden fazla olmayacak; acil bir güvenlik duyurusu dışında ara gönderim yapmıyorum.</p>
      <p style="margin:0 0 12px 0;">Şablonlara göz atabilirsiniz: <a href="https://xivizley.com.tr/architect" style="color:#0b5ed7;">xivizley.com.tr/architect</a></p>
      <p style="margin:0 0 12px 0;">Bu e-postayı yanıtlayarak bana doğrudan yazabilirsiniz — soruları tek tek okuyorum.</p>
      <p style="margin:0 0 4px 0;">— Alperen</p>

      <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0 14px 0;">
      <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
        Bu e-posta, xivizley.com.tr üzerindeki bülten formunda <strong>${safeEmail}</strong> adresiyle kayıt olduğunuz için gönderildi.<br>
        ${unsubscribeHtml}
        © ${year} XIVIZLEY
      </p>
    </div>
  </body>
  </html>`;
}

/** Eski görsel şablon — A/B karşılaştırması için korunuyor. */
function brandedWelcomeHtml(safeEmail: string, year: number): string {
  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #08090e; color: #f1f5f9; margin: 0; padding: 24px; }
      .container { max-width: 580px; margin: 0 auto; background: #0e131f; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; }
      .header { background: linear-gradient(135deg, #0f172a, #1e293b); padding: 32px 28px; text-align: center; border-bottom: 1px solid #334155; }
      .title { color: #38bdf8; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
      .sub { color: #94a3b8; margin: 8px 0 0 0; font-size: 13px; }
      .content { padding: 28px; font-size: 14px; line-height: 1.6; color: #cbd5e1; }
      .feature { background: #131b2e; border: 1px solid #1e293b; border-radius: 10px; padding: 14px; margin: 10px 0; }
      .btn { display: inline-block; background: linear-gradient(135deg, #0284c7, #06b6d4); color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 700; font-size: 13px; margin: 16px 0; }
      .footer { border-top: 1px solid #1e293b; padding: 20px 28px; font-size: 11px; color: #64748b; text-align: center; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <h1 class="title">XIVIZLEY Topluluğuna Hoş Geldin! 🚀</h1>
        <p class="sub">Görsel Docker & Homelab Mimarisi Platformu</p>
      </div>
      <div class="content">
        <p>Aramıza katıldığın için çok mutluyuz! Artık en yeni Docker Compose şablonları, port çakışması optimizasyonları ve homelab rehberleri doğrudan gelen kutuna gelecek.</p>
        
        <div class="feature">
          <strong style="color: #38bdf8;">🖥️ 150 Popüler Modül:</strong>
          <span style="color: #94a3b8;"> AdGuard, Nextcloud, Plex, Jellyfin, Vaultwarden ve daha fazlasını sürükle-bırak tasarla.</span>
        </div>
        <div class="feature">
          <strong style="color: #34d399;">⚡ 1-Tıkla VDS Kurulumu:</strong>
          <span style="color: #94a3b8;"> Üretilen curl betiğini sunucu terminaline yapıştır, tüm stack otomatik kurulsun.</span>
        </div>
        <div class="feature">
          <strong style="color: #a78bfa;">🤖 7/24 AI Destek:</strong>
          <span style="color: #94a3b8;"> Telegram botumuz (@xivizley_destek_bot) her an sorularına yanıt vermeye hazır.</span>
        </div>

        <p style="text-align: center;">
          <a href="https://xivizley.com.tr/architect" class="btn">Hemen Mimari Tasarlamaya Başla ➔</a>
        </p>
      </div>
      <div class="footer">
        Bu e-posta <a href="https://xivizley.com.tr" style="color: #38bdf8;">xivizley.com.tr</a> bültenine <strong>${safeEmail}</strong> adresiyle kayıt olduğunuz için gönderilmiştir.<br>
        © ${year} XIVIZLEY · Alperen
      </div>
    </div>
  </body>
  </html>
  `;
}

export async function sendNewsletterWelcomeEmail(email: string) {
  const variant = resolveWelcomeVariant();
  const unsubscribeUrl = buildUnsubscribeUrl(email);
  const { subject, html, text } = buildWelcomeEmail(email, variant, unsubscribeUrl ?? undefined);
  console.log(
    `[EMAIL] Hoş geldin şablonu: ${variant}${unsubscribeUrl ? ' (List-Unsubscribe aktif)' : ' (List-Unsubscribe kapalı: sır yok)'}`
  );
  return sendMail({ to: email, subject, html, text, headers: buildUnsubscribeHeaders(email) });
}
