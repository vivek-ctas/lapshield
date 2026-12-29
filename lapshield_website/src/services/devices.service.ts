import { apiFetch } from '@/lib/api';
import type { ApiEnvelope } from '@/types';

export interface PublicDeviceItem {
  id: string;
  brand: string;
  device_name: string;
  series?: string;
  model_number: string;
  model_years?: number[];
  screen_size: number;
  aspect_ratio?: string;
  device_type?: string;
  compatible_product_ids?: string[];
}

export async function fetchPublicDevices(): Promise<{
  devices: PublicDeviceItem[];
  error: string | null;
}> {
  const { data, error } = await apiFetch<ApiEnvelope<{ devices?: PublicDeviceItem[] }>>(
    '/public/devices',
  );
  if (error || !data?.data) {
    return { devices: [], error: error ?? 'Failed to load devices' };
  }
  return { devices: data.data.devices || [], error: null };
}
