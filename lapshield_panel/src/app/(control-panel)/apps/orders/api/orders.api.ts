import { API_BASE_URL } from '@/utils/api';
import { apiFetch, getAccessToken } from '@/utils/apiFetch';

export type OrderStatus =
  | 'pending_payment'
  | 'payment_verified'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface AdminOrder {
  id: string;
  order_code: string;
  client_order_id: string;
  customer: { name: string; phone: string; email: string };
  shipping_address: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
    landmark?: string;
  };
  items: Array<{
    product_id: string;
    name: string;
    slug: string;
    image_url: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }>;
  subtotal: number;
  shipping_fee: number;
  total: number;
  discount_code?: string;
  payment: {
    method: string;
    status: 'pending' | 'verified';
    paid_amount?: number;
    utr?: string;
    verified_at?: string;
    note?: string;
  };
  status: OrderStatus;
  status_history: Array<{ status: OrderStatus; at: string; by?: string; note?: string }>;
  tracking?: { courier?: string; tracking_number?: string; tracking_url?: string };
  admin_note?: string;
  customer_note?: string;
  emails: {
    confirmation: { status: string; attempts: number; last_error?: string; sent_at?: string };
    payment_verified: { status: string; attempts: number; last_error?: string; sent_at?: string };
    shipped: { status: string; attempts: number; last_error?: string; sent_at?: string };
  };
  created_at: string;
}

export async function listOrders(params: {
  status?: string;
  search?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.search) qs.set('search', params.search);
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const res = await apiFetch<{
    data: {
      results: AdminOrder[];
      page: number;
      total_pages: number;
      total_results: number;
      statusCounts: Record<string, number>;
    };
  }>(`/orders?${qs.toString()}`);
  return res.data;
}

export async function transitionOrderStatus(
  orderId: string,
  payload: {
    status: Exclude<OrderStatus, 'pending_payment'>;
    utr?: string;
    paid_amount?: number;
    confirm_mismatch?: boolean;
    courier?: string;
    tracking_number?: string;
    tracking_url?: string;
    note?: string;
  },
) {
  const res = await apiFetch<{ data: { order: AdminOrder } }>(`/orders/${orderId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data.order;
}

export async function updateOrderNote(orderId: string, admin_note: string) {
  const res = await apiFetch<{ data: { order: AdminOrder } }>(`/orders/${orderId}`, {
    method: 'PATCH',
    body: JSON.stringify({ admin_note }),
  });
  return res.data.order;
}

export async function resendOrderEmail(
  orderId: string,
  type: 'confirmation' | 'payment_verified' | 'shipped',
) {
  const res = await apiFetch<{ message: string; data: { order: AdminOrder } }>(
    `/orders/${orderId}/resend-email`,
    {
      method: 'POST',
      body: JSON.stringify({ type }),
    },
  );
  return res;
}

export async function downloadOrdersCsv(status?: string) {
  const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  const res = await fetch(`${API_BASE_URL}/orders/export${qs}`, {
    headers: { Authorization: `Bearer ${getAccessToken() || ''}` },
  });
  if (!res.ok) throw new Error('Failed to export CSV');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lapshield-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
