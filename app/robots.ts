import { MetadataRoute } from 'next';
import { SITE_URL, absoluteUrl } from '@/lib/constants/site';

export default function robots(): MetadataRoute.Robots {
  // Scripts and session-bound pages: nothing worth indexing, and a bash
  // installer showing up in search results only confuses users.
  const privateRoutes = ['/api/', '/login', '/durum', '/os', '/suite/install'];

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: privateRoutes,
      },
      {
        // AI crawlers get the whole public site. Enumerating individual pages
        // here used to drift from the real route table (e.g. /suite was
        // missing), silently hiding flagship pages from AI answers.
        userAgent: [
          'GPTBot',
          'OAI-SearchBot',
          'ChatGPT-User',
          'ClaudeBot',
          'Claude-User',
          'anthropic-ai',
          'PerplexityBot',
          'Google-Extended',
          'Applebot-Extended',
          'CCBot',
          'Bytespider',
          'Amazonbot',
          'DuckAssistBot',
        ],
        allow: '/',
        disallow: privateRoutes,
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: SITE_URL,
  };
}

