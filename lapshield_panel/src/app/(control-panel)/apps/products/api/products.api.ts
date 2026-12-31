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
  description?: string;
  full_html?: string;
  price: number;
  compare_at_price?: number | null;
  size: string;
  screen_size?: number;
  product_type?: string;
  is_privacy?: boolean;
  device_type?: 'laptop' | 'tablet' | 'mobile';
  brand?: string;
  device_name?: string;
  series?: string;
  model_numbers?: string[];
  model_years?: number[];
  aspect_ratio?: string;
  finish?: string;
  search_keywords?: string[];
  category_overrides?: string[];
  category_ids?: string[];
  compatible_device_ids?: string[];
  images: ProductImage[];
  features?: string[];
  specs?: Array<{ label: string; value: string }>;
  is_available: boolean;
  track_stock: boolean;
  stock_quantity?: number | null;
  status: number; // 0 = draft, 1 = published
  meta_title?: string;
  meta_description?: string;
  created_at: string;
}

export async function listProducts(params: {
  search?: string;
  status?: string;
  brand?: string;
  category_id?: string;
  device_type?: string;
  product_type?: string;
  is_available?: string;
  needs_details?: boolean;
  sortBy?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.status !== undefined && params.status !== 'all') qs.set('status', params.status);
  if (params.brand) qs.set('brand', params.brand);
  if (params.category_id) qs.set('category_id', params.category_id);
  if (params.device_type) qs.set('device_type', params.device_type);
  if (params.product_type) qs.set('product_type', params.product_type);
  if (params.is_available === 'true' || params.is_available === 'false') {
    qs.set('is_available', params.is_available);
  }
  if (params.needs_details) qs.set('needs_details', 'true');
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
      needsDetailsCount?: number;
    };
  }>(`/products?${qs.toString()}`);
  return res.data;
}

export async function createBrand(input: { name: string; aliases?: string[] }) {
  const res = await apiFetch<{ data: { brand: { id: string; name: string; slug: string } } }>(
    '/brands',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
  return res.data.brand;
}

export interface AdminCategoryOption {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  level: number;
  status: number;
  rule: {
    device_type?: 'laptop' | 'tablet' | 'mobile' | null;
    brand?: string | null;
    privacy?: boolean | null;
    other?: boolean;
  };
}

export async function listAdminCategories() {
  const all: AdminCategoryOption[] = [];
  for (let page = 1; page <= 50; page++) {
    const res = await apiFetch<{
      data: {
        categories?: AdminCategoryOption[];
        results?: AdminCategoryOption[];
        total_pages?: number;
      };
    }>(`/categories?limit=100&sortBy=name:asc&page=${page}`);
    const items = res.data.categories || res.data.results || [];
    all.push(...items);
    if (page >= (res.data.total_pages || 1) || items.length === 0) break;
  }
  return all;
}

export interface AdminDeviceOption {
  id: string;
  brand: string;
  device_name: string;
  series?: string;
  model_number: string;
  model_years?: number[];
  aspect_ratio?: string;
  screen_size: number;
  device_type: 'laptop' | 'tablet' | 'mobile';
  compatible_product_ids: string[];
  status: number;
}

export async function listAdminDevices() {
  const all: AdminDeviceOption[] = [];
  for (let page = 1; page <= 50; page++) {
    const res = await apiFetch<{
      data: { devices?: AdminDeviceOption[]; results?: AdminDeviceOption[]; total_pages?: number };
    }>(`/devices?limit=100&sortBy=device_name:asc&page=${page}`);
    const items = res.data.devices || res.data.results || [];
    all.push(...items);
    if (page >= (res.data.total_pages || 1) || items.length === 0) break;
  }
  return all;
}

export async function getProductOptions() {
  const res = await apiFetch<{
    data: {
      device_types: string[];
      product_types: string[];
      aspect_ratios: string[];
      finish_types: string[];
      brands: Array<{ id: string; name: string; slug: string }>;
      devices: string[];
      series: string[];
    };
  }>('/meta/product-options');
  return res.data;
}

export async function downloadProductsCsv() {
  const { API_BASE_URL } = await import('@/utils/api');
  const { getAccessToken } = await import('@/utils/apiFetch');
  const token = getAccessToken();
  const res = await fetch(`${API_BASE_URL}/products/export`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Failed to export products CSV');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lapshield-products.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export async function importProductsCsv(csv: string, dryRun = true) {
  const res = await apiFetch<{
    message: string;
    data: {
      dry_run: boolean;
      created?: number;
      updated: number;
      preview: Array<{ row: number; slug: string; name: string; status: string; error?: string }>;
    };
  }>(`/products/import?dry_run=${dryRun ? 'true' : 'false'}`, {
    method: 'POST',
    body: JSON.stringify({ csv }),
  });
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

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append('image', file);
  const res = await apiFetch<{ data: { url: string } }>('/uploads/images', {
    method: 'POST',
    body: form,
  });
  return res.data.url;
}
