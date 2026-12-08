import { MetadataRoute } from 'next';
import { BLOG_POSTS } from '@/lib/data/blog';
import { FORUM_TOPICS } from '@/lib/data/forum';
import { TRANSLATED_PAIRS, absoluteUrl } from '@/lib/constants/site';

const languagesFor = (pair: { tr: string; en: string }) => ({
  languages: {
    'tr-TR': absoluteUrl(pair.tr),
    'en-US': absoluteUrl(pair.en),
    'x-default': absoluteUrl(pair.en),
  },
});

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // lastModified must mean "content changed", not "a request happened".
  // Previously every entry used `new Date()`, so the file claimed the whole
  // site changed on every single build — crawlers learn to ignore that.
  const timestamps = [
    ...BLOG_POSTS.map((post) => post.updatedAt || post.publishedAt),
    ...FORUM_TOPICS.map((topic) => topic.updatedAt || topic.createdAt),
  ]
    .map((value) => new Date(value).getTime())
    .filter((value) => Number.isFinite(value));

  const lastContentUpdate = timestamps.length
    ? new Date(Math.max(...timestamps))
    : new Date('2026-01-01T00:00:00Z');

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      lastModified: lastContentUpdate,
      changeFrequency: 'daily',
      priority: 1.0,
      alternates: languagesFor(TRANSLATED_PAIRS.home),
    },
    {
      url: absoluteUrl('/en'),
      lastModified: lastContentUpdate,
      changeFrequency: 'daily',
      priority: 1.0,
      alternates: languagesFor(TRANSLATED_PAIRS.home),
    },
    {
      url: absoluteUrl('/architect'),
      lastModified: lastContentUpdate,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/compare'),
      lastModified: lastContentUpdate,
      changeFrequency: 'daily',
      priority: 0.95,
    },
    {
      url: absoluteUrl('/pricing'),
      lastModified: lastContentUpdate,
      changeFrequency: 'monthly',
      priority: 0.9,
      alternates: languagesFor(TRANSLATED_PAIRS.pricing),
    },
    {
      url: absoluteUrl('/en/pricing'),
      lastModified: lastContentUpdate,
      changeFrequency: 'monthly',
      priority: 0.9,
      alternates: languagesFor(TRANSLATED_PAIRS.pricing),
    },
    {
      url: absoluteUrl('/templates'),
      lastModified: lastContentUpdate,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: absoluteUrl('/suite'),
      lastModified: lastContentUpdate,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/guide'),
      lastModified: lastContentUpdate,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/feed'),
      lastModified: lastContentUpdate,
      changeFrequency: 'hourly',
      priority: 0.8,
    },
    {
      url: absoluteUrl('/blog'),
      lastModified: lastContentUpdate,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/forum'),
      lastModified: lastContentUpdate,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/destek'),
      lastModified: lastContentUpdate,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    // /contact is a 301 redirect to /destek (next.config.ts), so it must not be
    // listed here — sitemaps should only contain final, indexable URLs.
    {
      url: absoluteUrl('/about'),
      lastModified: lastContentUpdate,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/privacy'),
      lastModified: lastContentUpdate,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/benchmark'),
      lastModified: lastContentUpdate,
      changeFrequency: 'monthly',
      priority: 0.8,
      alternates: languagesFor(TRANSLATED_PAIRS.benchmark),
    },
    {
      url: absoluteUrl('/en/benchmark'),
      lastModified: lastContentUpdate,
      changeFrequency: 'monthly',
      priority: 0.8,
      alternates: languagesFor(TRANSLATED_PAIRS.benchmark),
    },
    {
      url: absoluteUrl('/press'),
      lastModified: lastContentUpdate,
      changeFrequency: 'monthly',
      priority: 0.7,
      alternates: languagesFor(TRANSLATED_PAIRS.press),
    },
    {
      url: absoluteUrl('/en/press'),
      lastModified: lastContentUpdate,
      changeFrequency: 'monthly',
      priority: 0.7,
      alternates: languagesFor(TRANSLATED_PAIRS.press),
    },
  ];

  // Templates live on a single page (/templates) as anchored cards; /templates
  // alone was already listed above. Fragment URLs (#id) are dropped here
  // because search engines ignore the fragment and treated all 38 entries as
  // duplicates of the same page.

  const blogPages: MetadataRoute.Sitemap = BLOG_POSTS.map((post) => ({
    url: absoluteUrl(`/blog/${post.slug}`),
    lastModified: new Date(post.updatedAt || post.publishedAt || lastContentUpdate),
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  const forumPages: MetadataRoute.Sitemap = FORUM_TOPICS.map((topic) => ({
    url: absoluteUrl(`/forum/topic/${topic.id}`),
    lastModified: new Date(topic.updatedAt || topic.createdAt || lastContentUpdate),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticPages, ...blogPages, ...forumPages];
}

