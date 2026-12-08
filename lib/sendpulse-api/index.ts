// ============================================================
// XIVIZLEY — SendPulse API modülü (dışa açık yüzey)
// lib/sendpulse-api/index.ts
// ============================================================

export {
  buildEmailPayload,
  createSendPulseClient,
  createSendPulseHttp,
  escapeHtml,
  htmlToText,
  sanitizeHeader,
  SendPulseClient,
  SendPulseHttp,
} from './client';

export type {
  SendEmailInput,
  SendEmailResult,
  SendPulseClientOptions,
  SendPulseEmailPayload,
  SendPulseHttpOptions,
  SendPulseMethod,
  SendPulseRequestOptions,
  SendPulseResponse,
  VerifyAuthResult,
} from './client';

export {
  DEFAULT_BASE_URL,
  DEFAULT_TIMEOUT_MS,
  hasSendPulseApiKey,
  loadConfig,
  loadHttpConfig,
  maskSecret,
} from './config';

export type { EnvLike, LoadConfigOptions, SendPulseConfig, SendPulseHttpConfig } from './config';

export { ConfigError, extractMessages, SendPulseApiError, SendPulseNetworkError } from './errors';

export type { SendPulseApiErrorOptions } from './errors';
