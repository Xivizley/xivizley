// ============================================================
// XIVIZLEY — Shared SSRF-Hardened Relay Helper
// lib/security/relay.ts
// ============================================================

import http from 'http';
import https from 'https';
import net from 'net';
import dns from 'dns';
import rateLimit from '@/lib/rateLimit';

const MAX_RELAY_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB cap to prevent OOM

export const relayRateLimiter = rateLimit({
  interval: 60 * 1000,
  uniqueTokenPerInterval: 500,
});

function extractIPv4FromMapped(clean: string): string | null {
  if (clean.startsWith('::ffff:') || clean.startsWith('0:0:0:0:0:ffff:')) {
    const rest = clean.replace(/^.*ffff:/, '');
    if (rest.includes('.')) {
      return rest;
    }
    const parts = rest.split(':');
    if (parts.length === 2) {
      const p1 = parseInt(parts[0] || '0', 16);
      const p2 = parseInt(parts[1] || '0', 16);
      if (!isNaN(p1) && !isNaN(p2)) {
        const a = (p1 >> 8) & 0xff;
        const b = p1 & 0xff;
        const c = (p2 >> 8) & 0xff;
        const d = p2 & 0xff;
        return `${a}.${b}.${c}.${d}`;
      }
    }
  }
  return null;
}

export function isPrivateOrReservedIP(ipStr: string): boolean {
  let clean = ipStr.toLowerCase().trim().replace(/^\[|\]$/g, '');

  const mappedIpv4 = extractIPv4FromMapped(clean);
  if (mappedIpv4) {
    clean = mappedIpv4;
  }

  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4) return true;
    const [a, b, c, d] = parts;
    if (a === undefined || b === undefined || c === undefined || d === undefined) return true;
    if (isNaN(a) || isNaN(b) || isNaN(c) || isNaN(d)) return true;

    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // RFC1918
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 127) return true; // Loopback
    if (a === 169 && b === 254) return true; // Link-local & Cloud Metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 198 && (b === 18 || b === 19)) return true;
    if ((a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113)) return true;
    if (a >= 224) return true; // Multicast / Reserved
    return false;
  }

  if (net.isIPv6(clean)) {
    if (clean === '::1' || clean === '::') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // Unique Local
    if (clean.startsWith('fe80:')) return true; // Link-local
    if (clean.startsWith('ff')) return true; // Multicast
    return false;
  }

  return false;
}

export function isBlockedHostname(host: string): boolean {
  const clean = host.toLowerCase().trim().replace(/^\[|\]$/g, '');
  return (
    clean === 'localhost' ||
    clean.endsWith('.localhost') ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal') ||
    clean === 'metadata.google.internal' ||
    clean === 'metadata.internal' ||
    clean === 'instance-data'
  );
}

/**
 * Only allow HTTP(S) standard ports (80, 443) or non-privileged ports (>= 1024)
 * such as the XIVIZLEY agent port (8050), blocking SSH/SMTP/DNS relay abuse.
 */
export function isAllowedRelayPort(parsedUrl: URL): boolean {
  if (!parsedUrl.port) {
    return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
  }
  const portNum = Number(parsedUrl.port);
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) return false;
  return portNum === 80 || portNum === 443 || portNum >= 1024;
}

export async function getValidatedPublicIp(host: string): Promise<string | null> {
  const clean = host.toLowerCase().trim().replace(/^\[|\]$/g, '');
  if (!clean || isBlockedHostname(clean) || isPrivateOrReservedIP(clean)) {
    return null;
  }
  if (net.isIP(clean)) {
    return clean;
  }
  try {
    const addresses = await dns.promises.lookup(clean, { all: true });
    if (!addresses || addresses.length === 0) return null;
    for (const record of addresses) {
      if (isPrivateOrReservedIP(record.address)) {
        return null;
      }
    }
    const first = addresses[0];
    return first ? first.address : null;
  } catch {
    return null;
  }
}

export function makeRelayRequest(
  urlStr: string,
  method: string,
  headers: Record<string, string>,
  pinnedIp: string,
  bodyData?: string,
  timeoutMs = 15000
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const isHttps = parsed.protocol === 'https:';
    const client = isHttps ? https : http;

    const reqHeaders: Record<string, string | number> = { ...headers };
    if (bodyData) {
      reqHeaders['Content-Length'] = Buffer.byteLength(bodyData);
    }

    const req = client.request(
      urlStr,
      {
        method,
        headers: reqHeaders,
        // Anti-SSRF & DNS Rebinding Guard: Force connection to the exact verified IP
        lookup: (_hostname, _options, cb) => {
          cb(null, pinnedIp, net.isIPv6(pinnedIp) ? 6 : 4);
        },
        rejectUnauthorized: false, // Self-signed TLS certificates for user VDS agents
        timeout: timeoutMs,
      },
      (res) => {
        let totalBytes = 0;
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_RELAY_RESPONSE_BYTES) {
            res.destroy();
            req.destroy();
            reject(new Error('Uzak sunucu yanıt boyutu sınırı aşıldı (2 MB)'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode || 200,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Sunucu isteği zaman aşımına uğradı (${Math.round(timeoutMs / 1000)}s)`));
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (bodyData) {
      req.write(bodyData);
    }
    req.end();
  });
}
