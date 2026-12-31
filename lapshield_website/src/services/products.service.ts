import { apiFetch, resolveImageUrl } from '@/lib/api';
import type { ApiEnvelope, CatalogParams, CatalogResponse, Product, SearchResponse } from '@/types';

export function mapApiProduct(p: any, idx = 0): Product {
  const images = Array.isArray(p.images)
    ? p.images.map((img: any) => ({
        url: resolveImageUrl(img?.url || img),
        alt: img?.alt || p.name,
      }))
    : [];
  return {
    ...p,
    id: p.id || p._id || idx + 1,
    type: p.type || p.product_type,
    image: resolveImageUrl(p.image || images[0]?.url),
    images,
  };
}

export async function fetchProducts(): Promise<{
  products: Product[];
  error: string | null;
}> {
  const { data, error } =
    await apiFetch<ApiEnvelope<{ products?: any[] } | any[]>>('/public/products');
  if (error || !data) {
    return { products: [], error: error ?? 'Failed to load products' };
  }
  const raw = Array.isArray(data.data) ? data.data : data.data?.products;
  const products = Array.isArray(raw) ? raw.map((p, idx) => mapApiProduct(p, idx)) : [];
  return { products, error: null };
}

export async function fetchProductBySlug(slug: string): Promise<{
  product: Product | null;
  similarProducts: Product[];
  error: string | null;
}> {
  const { data, error } = await apiFetch<
    ApiEnvelope<{ product?: any; similar_products?: any[] } | any>
  >(`/public/products/${encodeURIComponent(slug)}`);
  if (error || !data) {
    return { product: null, similarProducts: [], error: error ?? 'Failed to load product' };
  }
  const raw = (data.data as any)?.product ?? data.data;
  const rawSimilar = Array.isArray((data.data as any)?.similar_products)
    ? (data.data as any).similar_products
    : [];
  return {
    product: raw ? mapApiProduct(raw, 0) : null,
    similarProducts: rawSimilar.map((p: any, idx: number) => mapApiProduct(p, idx)),
    error: null,
  };
}

export async function searchProducts(
  q: string,
  limit = 8,
  signal?: AbortSignal,
): Promise<{ data: SearchResponse | null; error: string | null }> {
  const { data, error } = await apiFetch<ApiEnvelope<SearchResponse>>(
    `/public/search?q=${encodeURIComponent(q)}&limit=${limit}`,
    { signal },
    3000,
  );
  if (error || !data?.data) {
    return { data: null, error: error ?? 'Search unavailable' };
  }
  return {
    data: {
      ...data.data,
      products: (data.data.products || []).map((p, idx) => mapApiProduct(p, idx)),
    },
    error: null,
  };
}

export function buildCatalogQueryString(params: CatalogParams): string {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.category) qs.set('category', params.category);
  if (params.brand?.length) qs.set('brand', params.brand.join(','));
  if (params.device?.length) qs.set('device', params.device.join(','));
  if (params.model_number?.length) qs.set('model_number', params.model_number.join(','));
  if (params.series?.length) qs.set('series', params.series.join(','));
  if (params.size?.length) qs.set('size', params.size.join(','));
  if (params.year?.length) qs.set('year', params.year.join(','));
  if (params.aspect_ratio?.length) qs.set('aspect_ratio', params.aspect_ratio.join(','));
  if (params.type?.length) qs.set('type', params.type.join(','));
  if (params.finish?.length) qs.set('finish', params.finish.join(','));
  if (params.privacy) qs.set('privacy', params.privacy);
  if (params.availability) qs.set('availability', params.availability);
  if (params.device_type?.length) qs.set('device_type', params.device_type.join(','));
  if (params.min_price) qs.set('min_price', params.min_price);
  if (params.max_price) qs.set('max_price', params.max_price);
  if (params.sort) qs.set('sort', params.sort);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  return qs.toString();
}

export async function fetchCatalog(params: CatalogParams): Promise<{
  catalog: CatalogResponse | null;
  error: string | null;
}> {
  const qs = buildCatalogQueryString(params);
  const { data, error } = await apiFetch<ApiEnvelope<CatalogResponse>>(
    `/public/catalog${qs ? `?${qs}` : ''}`,
  );
  if (error || !data?.data) {
    return { catalog: null, error: error ?? 'Failed to load catalog' };
  }
  return {
    catalog: {
      ...data.data,
      results: (data.data.results || []).map((p, idx) => mapApiProduct(p, idx)),
    },
    error: null,
  };
}
