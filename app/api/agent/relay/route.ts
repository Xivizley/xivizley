// ============================================================
// XIVIZLEY — Live Agent Next.js Server Relay Proxy
// app/api/agent/relay/route.ts
// Bypasses browser Mixed Content, self-signed TLS warnings, and CORS
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getClientIp } from '@/lib/security/http';
import {
  getValidatedPublicIp,
  isAllowedRelayPort,
  makeRelayRequest,
  relayRateLimiter,
} from '@/lib/security/relay';

export const dynamic = 'force-dynamic';

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'DELETE']);

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    try {
      await relayRateLimiter.check(20, ip);
    } catch {
      return NextResponse.json(
        { error: 'Çok fazla proxy isteği gönderildi. Lütfen 1 dakika bekleyin.' },
        { status: 429 }
      );
    }

    const json = await req.json();
    let { targetUrl, endpoint = '/api/stats', method = 'GET', token, body } = json;

    if (!targetUrl || typeof targetUrl !== 'string') {
      return NextResponse.json({ error: 'targetUrl parametresi zorunludur.' }, { status: 400 });
    }

    const upperMethod = typeof method === 'string' ? method.toUpperCase().trim() : 'GET';
    if (!ALLOWED_METHODS.has(upperMethod)) {
      return NextResponse.json({ error: 'Desteklenmeyen HTTP metodu.' }, { status: 400 });
    }

    targetUrl = targetUrl.trim().replace(/\/$/, '');
    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      targetUrl = `https://${targetUrl}`;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(targetUrl);
    } catch {
      return NextResponse.json({ error: 'Geçersiz URL formatı.' }, { status: 400 });
    }

    if (!isAllowedRelayPort(parsedUrl)) {
      return NextResponse.json(
        { error: 'Güvenlik İhlali: Belirtilen port relay için izinli değil.' },
        { status: 403 }
      );
    }

    const validatedIp = await getValidatedPublicIp(parsedUrl.hostname);
    if (!validatedIp) {
      return NextResponse.json(
        { error: 'Güvenlik İhlali: Özel/Yerel ağ veya bulut metadata adreslerine erişim engellendi.' },
        { status: 403 }
      );
    }

    const safeEndpoint = typeof endpoint === 'string' && !/[\r\n]/.test(endpoint) ? endpoint.trim() : '/api/stats';
    const cleanEndpoint = safeEndpoint.startsWith('/') ? safeEndpoint : `/${safeEndpoint}`;
    const fullUrl = `${parsedUrl.origin}${cleanEndpoint}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (typeof token === 'string' && token.trim() && !/[\r\n]/.test(token)) {
      headers['Authorization'] = `Bearer ${token.trim()}`;
      headers['x-agent-token'] = token.trim();
    }

    const bodyStr = body ? JSON.stringify(body) : undefined;
    let relayRes: { status: number; body: string };

    try {
      relayRes = await makeRelayRequest(fullUrl, upperMethod, headers, validatedIp, bodyStr, 15000);
    } catch (err: unknown) {
      // If HTTPS failed, fallback to HTTP
      if (fullUrl.startsWith('https://')) {
        const httpUrl = fullUrl.replace(/^https:\/\//, 'http://');
        relayRes = await makeRelayRequest(httpUrl, upperMethod, headers, validatedIp, bodyStr, 15000);
      } else {
        throw err;
      }
    }

    let parsedData: unknown = null;
    try {
      parsedData = JSON.parse(relayRes.body);
    } catch {
      parsedData = relayRes.body;
    }

    return NextResponse.json(parsedData, { status: relayRes.status });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Bağlantı hatası';
    return NextResponse.json(
      { error: `Ajan ile iletişim kurulamadı: ${errorMsg}` },
      { status: 502 }
    );
  }
}
