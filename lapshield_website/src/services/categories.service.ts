import { apiFetch } from '@/lib/api';
import type { ApiEnvelope, CategoryNode } from '@/types';

export async function fetchCategoryTree(includeEmpty = false): Promise<{
  categories: CategoryNode[];
  error: string | null;
}> {
  const qs = includeEmpty ? '?include_empty=true' : '';
  const { data, error } = await apiFetch<ApiEnvelope<{ categories: CategoryNode[] }>>(
    `/public/categories${qs}`,
  );
  if (error || !data?.data) {
    return { categories: [], error: error ?? 'Failed to load categories' };
  }
  return { categories: data.data.categories || [], error: null };
}
