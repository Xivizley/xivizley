import type { Metadata } from 'next';
import { FORUM_TOPICS } from '@/lib/data/forum';
import { buildAlternates } from '@/lib/metadata';

function summarize(content: string, maxLength = 155): string {
  const text = content.replace(/\s+/g, ' ').trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
}

/**
 * Topic pages are client components, so they cannot export metadata. Without
 * this layout they inherited `canonical: /forum` from app/forum/layout.tsx and
 * every discussion declared itself a duplicate of the forum index.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const topic = FORUM_TOPICS.find((item) => item.id === id);

  if (!topic) {
    return { title: 'Konu bulunamadı', robots: { index: false, follow: true } };
  }

  return {
    title: topic.title,
    description: summarize(topic.content),
    openGraph: {
      title: `${topic.title} — XIVIZLEY Forum`,
      description: summarize(topic.content),
      type: 'article',
    },
    alternates: buildAlternates(`/forum/topic/${topic.id}`),
  };
}

export default function ForumTopicLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
