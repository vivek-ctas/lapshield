import { apiFetch } from '@/lib/api';
import type { ApiEnvelope } from '@/types';

export interface CreateOrderPayload {
  client_order_id: string;
  customer: { name: string; phone: string; email: string };
  shipping_address: {
    line1: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
    landmark?: string;
  };
  items: Array<{ product_id?: string; slug?: string; quantity: number }>;
  customer_note?: string;
}

export async function createPublicOrder(payload: CreateOrderPayload): Promise<{
  data: any | null;
  error: string | null;
}> {
  const { data, error } = await apiFetch<ApiEnvelope<any>>(
    '/public/orders',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    15000,
  );
  if (error || !data) {
    return { data: null, error: error ?? 'Failed to place order' };
  }
  return { data: data.data ?? data, error: null };
}
