import { apiFetch, resolveImageUrl } from '@/lib/api';
import type { ApiEnvelope, Product } from '@/types';

export function mapApiProduct(p: any, idx = 0): Product {
  return {
    ...p,
    id: p.id || p._id || idx + 1,
    image: resolveImageUrl(p.image),
  };
}

export async function fetchProducts(): Promise<{
  products: Product[];
  error: string | null;
}> {
  const { data, error } = await apiFetch<ApiEnvelope<{ products?: any[] } | any[]>>(
    '/public/products',
  );
  if (error || !data) {
    return { products: [], error: error ?? 'Failed to load products' };
  }
  const raw = Array.isArray(data.data) ? data.data : data.data?.products;
  const products = Array.isArray(raw) ? raw.map((p, idx) => mapApiProduct(p, idx)) : [];
  return { products, error: null };
}

export async function fetchProductBySlug(slug: string): Promise<{
  product: Product | null;
  error: string | null;
}> {
  const { data, error } = await apiFetch<ApiEnvelope<{ product?: any } | any>>(
    `/public/products/${encodeURIComponent(slug)}`,
  );
  if (error || !data) {
    return { product: null, error: error ?? 'Failed to load product' };
  }
  const raw = (data.data as any)?.product ?? data.data;
  return { product: raw ? mapApiProduct(raw, 0) : null, error: null };
}
