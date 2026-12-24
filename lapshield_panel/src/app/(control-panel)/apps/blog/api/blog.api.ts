import { apiFetch } from '@/utils/apiFetch';

export interface AdminBlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  cover_image: string;
  content: string;
  author: string;
  read_time: string;
  tags: string[];
  published_at?: string;
  status: number; // 0 = draft, 1 = published
  meta_title?: string;
  meta_description?: string;
  created_at: string;
}

export async function listBlogPosts(params: {
  search?: string;
  status?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.status !== undefined && params.status !== 'all') qs.set('status', params.status);
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const res = await apiFetch<{
    data: {
      results: AdminBlogPost[];
      page: number;
      limit: number;
      total_pages: number;
      total_results: number;
    };
  }>(`/blog?${qs.toString()}`);
  return res.data;
}

export async function createBlogPost(payload: Partial<AdminBlogPost>) {
  const res = await apiFetch<{ data: { post: AdminBlogPost } }>('/blog', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data.post;
}

export async function updateBlogPost(id: string, payload: Partial<AdminBlogPost>) {
  const res = await apiFetch<{ data: { post: AdminBlogPost } }>(`/blog/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data.post;
}

export async function updateBlogStatus(id: string, status: number) {
  const res = await apiFetch<{ data: { post: AdminBlogPost } }>(`/blog/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return res.data.post;
}

export async function deleteBlogPost(id: string) {
  await apiFetch(`/blog/${id}`, { method: 'DELETE' });
}
