// ============================================================
// XIVIZLEY — Cloud Push Next.js Server Relay Proxy
// app/api/cloud-push/relay/route.ts
// Bypasses browser Mixed Content (HTTPS -> HTTP) and self-signed TLS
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

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    try {
      await relayRateLimiter.check(10, ip);
    } catch {
      return NextResponse.json(
        { error: 'Çok fazla dağıtım isteği gönderildi. Lütfen 1 dakika bekleyin.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    let { targetUrl, composeYaml, title, token, agentToken } = body;
    const rawAuthToken =
      token ||
      agentToken ||
      req.headers.get('x-agent-token') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

    if (!targetUrl || typeof targetUrl !== 'string') {
      return NextResponse.json({ error: 'Ajan URL adresi belirtilmedi.' }, { status: 400 });
    }

    if (typeof composeYaml !== 'string' || !composeYaml.trim() || composeYaml.length > 512 * 1024) {
      return NextResponse.json({ error: 'Geçersiz veya aşırı büyük Compose YAML verisi.' }, { status: 400 });
    }

    // Sanitize target URL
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
        { error: 'Güvenlik İhlali: Belirtilen port cloud-push için izinli değil.' },
        { status: 403 }
      );
    }

    const host = parsedUrl.hostname.toLowerCase().trim();
    const validatedIp = await getValidatedPublicIp(host);
    if (!validatedIp) {
      return NextResponse.json(
        { error: 'Güvenlik İhlali: Özel/Yerel ağ (RFC1918), Loopback veya Bulut Metadata adreslerine SSRF erişimi engellendi.' },
        { status: 403 }
      );
    }

    // Target endpoint resolution using verified origin
    const endpoint = parsedUrl.pathname.endsWith('/api/cloud-push')
      ? `${parsedUrl.origin}${parsedUrl.pathname}`
      : `${parsedUrl.origin}/api/cloud-push`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (typeof rawAuthToken === 'string' && rawAuthToken.trim() && !/[\r\n]/.test(rawAuthToken)) {
      headers['Authorization'] = `Bearer ${rawAuthToken.trim()}`;
      headers['x-agent-token'] = rawAuthToken.trim();
    }

    const payload = JSON.stringify({ composeYaml, title });
    let relayRes: { status: number; body: string };

    try {
      relayRes = await makeRelayRequest(endpoint, 'POST', headers, validatedIp, payload, 30000);
    } catch (relayErr: unknown) {
      // If HTTPS failed, try HTTP fallback
      if (endpoint.startsWith('https://')) {
        const httpEndpoint = endpoint.replace(/^https:\/\//, 'http://');
        relayRes = await makeRelayRequest(httpEndpoint, 'POST', headers, validatedIp, payload, 30000);
      } else {
        throw relayErr;
      }
    }

    let parsedData: { error?: string; message?: string } = {};
    try {
      parsedData = JSON.parse(relayRes.body) as { error?: string; message?: string };
    } catch {}

    if (relayRes.status >= 400) {
      return NextResponse.json(
        { error: parsedData.error || `Ajan hata döndürdü (HTTP ${relayRes.status})` },
        { status: relayRes.status }
      );
    }

    return NextResponse.json({
      success: true,
      message: parsedData.message || 'Stack başarıyla canlıya alındı!',
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Bağlantı hatası';
    return NextResponse.json(
      {
        error: `Ajana ulaşılamadı (${errorMsg}). Sunucunuzda Port 8050 açık ve XIVIZLEY Agent çalışıyor mu?`,
      },
      { status: 502 }
    );
  }
}
