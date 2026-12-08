// ============================================================
// XIVIZLEY — SendPulse Official API & CRM Integration Client
// lib/sendpulse.ts
//
// Tüm çağrılar `lib/sendpulse-api` HTTP çekirdeğinden geçer:
//   • 15 sn zaman aşımı, Bearer auth, tipli hatalar (status + ipucu)
//   • Anahtar çağrı anında okunur (env değişikliği için süreç yeniden başlaması yeter)
//   • Hata durumunda `{ success: false, error }` döner ve loglanır —
//     çağıran route'lar başarısızlığı görünür kılmakla yükümlüdür.
// ============================================================

import { createSendPulseHttp, ConfigError, SendPulseApiError, type SendPulseResponse } from './sendpulse-api';

const ADDRESS_BOOK_ID = 788650; // XIVIZLEY AI Destek
const PIPELINE_ID = 183494; // Varsayılan Satış Hattı
const STEP_ID = 639114; // default_step_new (Yeni)

export interface SendPulseResult<T = unknown> {
  success: boolean;
  /** HTTP durum kodu (istek atıldıysa). */
  status?: number;
  /** SendPulse yanıt gövdesi. */
  data?: T;
  /** Başarısızlıkta okunabilir neden (log ile aynı metin). */
  error?: string;
}

function describeError(error: unknown): string {
  if (error instanceof SendPulseApiError || error instanceof ConfigError) return error.message;
  return error instanceof Error ? error.message : String(error);
}

async function callSendPulse<T>(
  logLabel: string,
  run: () => Promise<SendPulseResponse>
): Promise<SendPulseResult<T>> {
  try {
    const { status, raw } = await run();
    return { success: true, status, data: raw as T };
  } catch (error) {
    const message = describeError(error);
    console.error(`[${logLabel}]: ${message}`);
    const status = error instanceof SendPulseApiError ? error.status : undefined;
    return { success: false, error: message, ...(status === undefined ? {} : { status }) };
  }
}

/**
 * Aboneyi SendPulse Address Book'a ekler (Automation 360 tetikler).
 * Aynı e-posta ikinci kez eklenirse SendPulse `result: true` döner ama kayıt sayısı artmaz.
 */
export async function addSubscriberToSendPulse(email: string, name?: string): Promise<SendPulseResult> {
  return callSendPulse('SendPulse Add Subscriber Error', () =>
    createSendPulseHttp().request(`/addressbooks/${ADDRESS_BOOK_ID}/emails`, {
      method: 'POST',
      body: { emails: [{ email, ...(name ? { variables: { name } } : {}) }] },
    })
  );
}

/** Aboneyi SendPulse Address Book'tan siler (tek tıkla abonelikten çıkma). */
export async function removeSubscriberFromSendPulse(email: string): Promise<SendPulseResult> {
  return callSendPulse('SendPulse Remove Subscriber Error', () =>
    createSendPulseHttp().request(`/addressbooks/${ADDRESS_BOOK_ID}/emails`, {
      method: 'DELETE',
      body: { emails: [{ email }] },
    })
  );
}

/**
 * SendPulse CRM'de yeni bir fırsat (deal) açar — kurucuya mobil push gider.
 */
export async function createCrmDeal(
  name: string,
  price = 0,
  currency = 'TRY'
): Promise<SendPulseResult> {
  return callSendPulse('SendPulse Create Deal Error', () =>
    createSendPulseHttp().request('/crm/v1/deals', {
      method: 'POST',
      body: { pipelineId: PIPELINE_ID, stepId: STEP_ID, name, price, currency },
    })
  );
}

/**
 * xivizley.com.tr web push abonelerine bildirim gönderir.
 */
export async function sendWebPushNotification({
  title,
  body,
  link = 'https://xivizley.com.tr',
  ttl = 86400,
}: {
  title: string;
  body: string;
  link?: string;
  ttl?: number;
}): Promise<SendPulseResult> {
  return callSendPulse('SendPulse Web Push Error', () =>
    createSendPulseHttp().request('/push/tasks', {
      method: 'POST',
      body: {
        title,
        body,
        website_id: Number(process.env.SENDPULSE_WEBSITE_ID || '74097'),
        link,
        ttl,
      },
    })
  );
}
