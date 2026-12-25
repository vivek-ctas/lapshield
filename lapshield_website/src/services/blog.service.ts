import { apiFetch, resolveImageUrl } from '@/lib/api';
import type { ApiEnvelope, BlogPost } from '@/types';

export function mapApiBlogPost(post: any): BlogPost {
  return {
    ...post,
    image: resolveImageUrl(post.image),
  };
}

export async function fetchBlogPosts(): Promise<{
  posts: BlogPost[];
  error: string | null;
}> {
  const { data, error } = await apiFetch<ApiEnvelope<{ posts?: any[] } | any[]>>(
    '/public/blog',
  );
  if (error || !data) {
    return { posts: [], error: error ?? 'Failed to load blog posts' };
  }
  const raw = Array.isArray(data.data) ? data.data : data.data?.posts;
  const posts = Array.isArray(raw) ? raw.map(mapApiBlogPost) : [];
  return { posts, error: null };
}

export async function fetchBlogPostBySlug(slug: string): Promise<{
  post: BlogPost | null;
  error: string | null;
}> {
  const { data, error } = await apiFetch<ApiEnvelope<{ post?: any } | any>>(
    `/public/blog/${encodeURIComponent(slug)}`,
  );
  if (error || !data) {
    return { post: null, error: error ?? 'Failed to load blog post' };
  }
  const raw = (data.data as any)?.post ?? data.data;
  return { post: raw ? mapApiBlogPost(raw) : null, error: null };
}
