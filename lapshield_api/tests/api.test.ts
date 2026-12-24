process.env.NODE_ENV = 'test';
process.env.MONGODB_URL = process.env.MONGODB_URL || 'mongodb://127.0.0.1:27017/lapshield';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-123456';

import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { normalizePhoneToE164 } from '../src/services/order.service.js';
import { escapeHtml } from '../src/emails/order-email.templates.js';

describe('Lapshield API — Security Gate & Helpers', () => {
  it('returns 200 on /health and /api/health', async () => {
    const r1 = await request(app).get('/health');
    expect(r1.status).toBe(200);
    const r2 = await request(app).get('/api/health');
    expect(r2.status).toBe(200);
  });

  it('blocks protected admin routes with 401 when no JWT is provided', async () => {
    const protectedGetPaths = [
      '/api/orders',
      '/api/products',
      '/api/blog',
      '/api/leads',
      '/api/content',
      '/api/settings',
      '/api/dashboard/summary',
    ];
    for (const p of protectedGetPaths) {
      const res = await request(app).get(p);
      expect(res.status, `Expected 401 on GET ${p}`).toBe(401);
    }

    const uploadRes = await request(app).post('/api/uploads/images');
    expect(uploadRes.status).toBe(401);
  });

  it('allows POST /api/orders and POST /api/leads compatibility aliases through public gate and validates body', async () => {
    const orderRes = await request(app).post('/api/orders').send({});
    expect(orderRes.status).toBe(400);

    const leadRes = await request(app).post('/api/leads').send({});
    expect(leadRes.status).toBe(400);
  });

  it('rejects honeypot-filled public submissions with 400', async () => {
    const leadRes = await request(app).post('/api/public/leads').send({
      name: 'Bot',
      email: 'bot@example.com',
      message: 'Spam message',
      website: 'https://spam.example.com',
    });
    expect(leadRes.status).toBe(400);
  });

  it('normalizes Indian phone numbers to E.164', () => {
    expect(normalizePhoneToE164('9519521212')).toBe('+919519521212');
    expect(normalizePhoneToE164('91 95195-21212')).toBe('+919519521212');
    expect(normalizePhoneToE164('+919519521212')).toBe('+919519521212');
    expect(() => normalizePhoneToE164('123')).toThrow();
  });

  it('escapes HTML in email templates', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;',
    );
  });
});
