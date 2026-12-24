import { apiFetch } from '@/utils/apiFetch';

export interface ProductImage {
  url: string;
  alt?: string;
}

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  subtitle?: string;
  ribbon?: string;
  short_description?: string;
  description?: string;
  full_html?: string;
  price: number;
  compare_at_price?: number | null;
  size: string;
  product_type?: string;
  images: ProductImage[];
  is_available: boolean;
  track_stock: boolean;
  stock_quantity?: number | null;
  sort_order: number;
  status: number; // 0 = draft, 1 = published
  meta_title?: string;
  meta_description?: string;
  created_at: string;
}

export async function listProducts(params: {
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
      results: AdminProduct[];
      page: number;
      limit: number;
      total_pages: number;
      total_results: number;
    };
  }>(`/products?${qs.toString()}`);
  return res.data;
}

export async function createProduct(payload: Partial<AdminProduct>) {
  const res = await apiFetch<{ data: { product: AdminProduct } }>('/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data.product;
}

export async function updateProduct(id: string, payload: Partial<AdminProduct>) {
  const res = await apiFetch<{ data: { product: AdminProduct } }>(`/products/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data.product;
}

export async function updateProductStatus(id: string, status: number) {
  const res = await apiFetch<{ data: { product: AdminProduct } }>(`/products/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return res.data.product;
}

export async function deleteProduct(id: string) {
  await apiFetch(`/products/${id}`, { method: 'DELETE' });
}

export async function reorderProducts(orderedIds: string[]) {
  await apiFetch('/products/reorder', {
    method: 'PATCH',
    body: JSON.stringify({ orderedIds }),
  });
}

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append('image', file);
  const res = await apiFetch<{ data: { url: string } }>('/uploads/images', {
    method: 'POST',
    body: form,
  });
  return res.data.url;
}
