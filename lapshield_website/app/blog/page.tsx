import type { Metadata } from 'next';
import BlogListScreen from '@/screens/blog';
import { fetchBlogPosts } from '@/services/blog.service';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildMetadata({
  title: 'Blog',
  description:
    'Tips, guides, and updates about laptop screen protection, privacy filters, anti-glare guards, and display care from Lapshield.',
  path: '/blog',
});

export default async function BlogPage() {
  const { posts, error } = await fetchBlogPosts();
  return <BlogListScreen initialPosts={error ? undefined : posts} />;
}
