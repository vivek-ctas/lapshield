import { apiFetch } from '@/lib/api';

export interface CreateLeadPayload {
  name: string;
  email: string;
  phone?: string;
  message: string;
  source?: string;
}

export async function createPublicLead(payload: CreateLeadPayload): Promise<{
  error: string | null;
}> {
  const { error } = await apiFetch('/public/leads', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return { error };
}
