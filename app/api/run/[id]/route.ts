import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { generateVdsDeployScript } from '@/lib/generators/deploymentGenerator';
import type { ArchitectNode, ArchitectEdge } from '@/lib/types';
import rateLimit from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const limiter = rateLimit({
  interval: 60 * 1000, // 60 seconds
  uniqueTokenPerInterval: 500,
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ip = request.headers.get('cf-connecting-ip') ||
               request.headers.get('x-real-ip') ||
               request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
               '127.0.0.1';

    try {
      await limiter.check(30, ip); // 🛡️ Rate limit: Max 30 script generations per minute per IP
    } catch {
      return new NextResponse(
        `#!/usr/bin/env bash\necho "❌ Hata: İstek limiti aşıldı (Rate limit exceeded). Lütfen 1 dakika sonra tekrar deneyin."\nexit 1\n`,
        {
          status: 429,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }
      );
    }

    const { id } = await params;
    const arch = await db.architecture.findUnique({
      where: { id },
    });

    if (!arch) {
      return new NextResponse(
        `#!/usr/bin/env bash\necho "❌ Hata: Belirtilen mimari (${id}) bulunamadı veya silinmiş."\nexit 1\n`,
        {
          status: 404,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }
      );
    }

    let nodes: ArchitectNode[] = [];
    let edges: ArchitectEdge[] = [];
    if (arch.canvasJson) {
      try {
        const parsed = JSON.parse(arch.canvasJson);
        if (Array.isArray(parsed)) {
          nodes = parsed;
        } else {
          nodes = parsed.nodes || [];
          edges = parsed.edges || [];
        }
      } catch {
        nodes = [];
        edges = [];
      }
    }

    const script = generateVdsDeployScript(nodes, edges, { title: arch.title });

    return new NextResponse(script, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=60',
      },
    });
  } catch (error) {
    console.error('Run API Error:', error);
    return new NextResponse(
      `#!/usr/bin/env bash\necho "❌ Hata: Script oluşturulurken bir sorun oluştu."\nexit 1\n`,
      {
        status: 500,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      }
    );
  }
}
