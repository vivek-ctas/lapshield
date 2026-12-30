import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import type { SystemLogOperation } from '../models/system-log.model.js';
import { Product } from '../models/product.model.js';
import { Brand } from '../models/brand.model.js';
import { Category } from '../models/category.model.js';
import { Device } from '../models/device.model.js';
import { Order } from '../models/order.model.js';
import { BlogPost } from '../models/blog-post.model.js';
import { Lead } from '../models/lead.model.js';
import { ContentSection } from '../models/content-section.model.js';
import { SiteSetting } from '../models/site-setting.model.js';
import { cleanSnapshot, diffSnapshots, systemLog } from '../utils/system-log.js';

const MODULE_MAP: Record<string, string> = {
  products: 'product',
  categories: 'category',
  brands: 'brand',
  devices: 'device',
  orders: 'order',
  blog: 'blog',
  leads: 'lead',
  content: 'content',
  settings: 'settings',
  uploads: 'upload',
  users: 'user',
  auth: 'auth',
};

/** Modules that map to an auditable collection / business entity. */
const AUDITED_MODULES = new Set(Object.values(MODULE_MAP));

/**
 * Module → Mongoose model used for DB before/after snapshots. Using the models (instead of
 * hard-coded collection names) guarantees the correct collection, since some schemas override
 * it (e.g. `tbl_brand`, `tbl_category`, `tbl_device`) while others rely on pluralization.
 */
const MODEL_BY_MODULE: Record<string, { model: any; byKey?: boolean }> = {
  product: { model: Product },
  brand: { model: Brand },
  category: { model: Category },
  device: { model: Device },
  order: { model: Order },
  blog: { model: BlogPost },
  lead: { model: Lead },
  content: { model: ContentSection, byKey: true },
  settings: { model: SiteSetting, byKey: true },
};

const ID_RE = /^[a-f0-9]{24}$/i;

interface EntityTarget {
  module: string;
  id: string;
  byKey: boolean;
}

/** Resolves the real MongoDB collection name for a module (for the `entity_collection` field). */
function collectionNameFor(module: string): string | null {
  const entry = MODEL_BY_MODULE[module];
  if (!entry) return null;
  try {
    return entry.model.collection?.collectionName ?? null;
  } catch {
    return null;
  }
}

function moduleKeyFromPath(originalUrl: string): string {
  const clean =
    String(originalUrl || '')
      .replace(/^\/api\/?/, '')
      .split('?')[0] || '';
  const segments = clean.split('/').filter(Boolean);
  if (segments[0] === 'public' && segments[1]) {
    return MODULE_MAP[segments[1]] || segments[1];
  }
  const first = segments[0] || 'system';
  return MODULE_MAP[first] || first;
}

function operationFromMethod(method: string): SystemLogOperation | null {
  const m = method.toUpperCase();
  if (m === 'POST') return 'CREATE';
  if (m === 'PATCH' || m === 'PUT') return 'UPDATE';
  if (m === 'DELETE') return 'DELETE';
  return null;
}

/** Fine-grained action derived from the method + route. */
function actionFromRequest(method: string, path: string): string {
  const m = method.toUpperCase();
  const p = String(path || '').toLowerCase();
  if (p.includes('/import') || p.includes('/upload')) return 'import';
  if (p.includes('/export')) return 'export';
  if (p.includes('/recompute')) return 'recompute';
  if (p.includes('/resend-email')) return 'resend_email';
  if (m === 'POST') return 'create';
  if (m === 'PATCH' || m === 'PUT') return 'update';
  if (m === 'DELETE') return 'delete';
  return m.toLowerCase();
}

/** `/api/products/<id>/status` → `/api/products/:id/status` (ids masked, no query string). */
function routePatternFromPath(path: string): string {
  const clean = String(path || '').split('?')[0] ?? '';
  return clean
    .split('/')
    .map((segment) => (ID_RE.test(segment) ? ':id' : segment))
    .join('/');
}

function getClientIp(req: Request): string | null {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  if (req.ip) return req.ip;
  const socketIp = (req.socket as any)?.remoteAddress;
  return socketIp ? String(socketIp) : null;
}

function resolveEntityTarget(path: string, module: string): EntityTarget | null {
  const entry = MODEL_BY_MODULE[module];
  if (!entry) return null;

  const clean = String(path || '').split('?')[0] ?? '';
  const segments = clean.split('/').filter(Boolean);

  if (entry.byKey) {
    if (module === 'settings') {
      return { module, id: 'default', byKey: true };
    }
    // content: /api/content/:key
    const key = segments[2];
    if (!key || ID_RE.test(key)) return null;
    return { module, id: String(key).toLowerCase(), byKey: true };
  }

  const id = segments.find((segment) => ID_RE.test(segment));
  if (!id || !mongoose.Types.ObjectId.isValid(id)) return null;
  return { module, id, byKey: false };
}

async function fetchSnapshot(target: EntityTarget): Promise<Record<string, unknown> | null> {
  const entry = MODEL_BY_MODULE[target.module];
  if (!entry) return null;
  try {
    const filter = target.byKey
      ? { key: target.id }
      : { _id: new mongoose.Types.ObjectId(target.id) };
    const doc = await entry.model.findOne(filter).lean();
    return doc ? cleanSnapshot(doc as Record<string, any>) : null;
  } catch {
    return null;
  }
}

/** Finds an entity id inside a response payload, unwrapping `{ data: { product: {...} } }`. */
function findEntityIdIn(value: unknown, depth = 0): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value) || depth > 2) return null;
  const obj = value as Record<string, any>;
  const direct = obj._id ?? obj.id;
  if (direct != null && ID_RE.test(String(direct))) return String(direct);
  for (const nested of Object.values(obj)) {
    const found = findEntityIdIn(nested, depth + 1);
    if (found) return found;
  }
  return null;
}

function extractIdFromResponse(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const obj = body as Record<string, any>;
  return findEntityIdIn(obj.data) ?? findEntityIdIn(obj);
}

/** Compact response summary stored in `meta`. */
function summarizeResponse(body: unknown): Record<string, unknown> | undefined {
  if (body == null) return undefined;
  if (Array.isArray(body)) return { type: 'array', length: body.length };
  if (typeof body !== 'object') return { type: typeof body };

  const obj = body as Record<string, any>;
  const meta: Record<string, unknown> = {};
  const payload = obj.data !== undefined && obj.data !== null ? obj.data : obj;

  const entityId = findEntityIdIn(obj.data) ?? findEntityIdIn(obj);
  if (entityId) meta.id = entityId;

  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    if (Array.isArray(payload.items)) {
      meta.items = payload.items.length;
      if (payload.total !== undefined) meta.total = payload.total;
      if (payload.page !== undefined) meta.page = payload.page;
    }
  }
  if (obj.deleted != null) meta.deleted = obj.deleted;
  if (obj.message) meta.message = String(obj.message).slice(0, 200);

  if (Object.keys(meta).length) return meta;
  return { keys: Object.keys(obj).slice(0, 12) };
}

function buildMessage(
  method: string,
  path: string,
  statusCode: number,
  changes: Array<{ field: string }>,
): string {
  const base = `${method} ${String(path || '').split('?')[0]} → ${statusCode}`;
  if (!changes.length) return base;
  const fields = changes
    .map((change) => change.field)
    .slice(0, 8)
    .join(', ');
  return `${base} · changed: ${fields}${changes.length > 8 ? '…' : ''}`;
}

/**
 * Automatically records audit logs for all mutating API requests (POST, PATCH, PUT, DELETE),
 * skipping endpoints that already write detailed service-level logs (auth, users) or read-only
 * quotes. Captures module + action, actor snapshot, route pattern, entity
 * reference, DB before/after snapshots with field-level diffs, message and error.
 */
export const systemAuditMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const operation = operationFromMethod(req.method);
  if (!operation) {
    next();
    return;
  }

  const url = req.originalUrl || req.url || '';
  // auth.service.ts and user.service.ts already write explicit logs with before/after context;
  // /public/cart/quote is a read-only calculation POST.
  if (
    url.startsWith('/api/auth') ||
    url.startsWith('/api/users') ||
    url.startsWith('/api/public/cart/quote')
  ) {
    next();
    return;
  }

  const method = req.method.toUpperCase();
  const module = moduleKeyFromPath(url);
  if (!AUDITED_MODULES.has(module)) {
    next();
    return;
  }

  const startedAt = Date.now();
  const action = actionFromRequest(method, url);
  const target = resolveEntityTarget(url, module);

  // Capture the response body + route params while the request context is still intact.
  let responseBody: unknown;
  let capturedParams: Record<string, unknown> | null = null;
  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    responseBody = body;
    capturedParams = { ...((req.params as Record<string, unknown>) || {}) };
    return originalJson(body as any);
  }) as typeof res.json;

  void (async () => {
    const before = target ? await fetchSnapshot(target) : null;

    res.on('finish', () => {
      void (async () => {
        try {
          const user = (req as any).user;
          const statusCode = res.statusCode;
          const success = statusCode < 400;
          const durationMs = Math.max(0, Date.now() - startedAt);

          let entityId = target?.id ?? null;
          const entityCollection = collectionNameFor(module);
          let after: Record<string, unknown> | null = null;

          if (success) {
            if (!entityId) entityId = extractIdFromResponse(responseBody);

            if (target) {
              after = await fetchSnapshot(target);
            } else if (
              entityId &&
              MODEL_BY_MODULE[module] &&
              !MODEL_BY_MODULE[module].byKey &&
              ID_RE.test(entityId)
            ) {
              after = await fetchSnapshot({ module, id: entityId, byKey: false });
            }
            if (!after && operation === 'CREATE' && responseBody) {
              const payload = (responseBody as any)?.data;
              if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
                after = cleanSnapshot(payload as Record<string, any>);
              }
            }
          }

          const payloadBody =
            req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0
              ? (req.body as Record<string, unknown>)
              : null;

          const changes = success
            ? diffSnapshots(
                before,
                after,
                method === 'PATCH' || method === 'PUT' ? payloadBody : undefined,
              )
            : [];

          const errorMessage = success
            ? null
            : String(
                (res.locals as any)?.errorMessage ||
                  (responseBody as any)?.message ||
                  `Request failed with status ${statusCode}`,
              );

          const params = capturedParams ?? ((req.params as Record<string, unknown>) || {});
          const query = (req.query as Record<string, unknown>) || {};

          void systemLog({
            operation,
            key: module,
            action,
            data: payloadBody ?? (Object.keys(params).length > 0 ? params : { path: url }),
            actorId: user?._id ? String(user._id) : null,
            actorRole: user?.role ?? null,
            userEmail: user?.email ?? (payloadBody?.email ? String(payloadBody.email) : null),
            userName: user?.name ?? null,
            ip: getClientIp(req),
            userAgent: req.headers['user-agent'] ? String(req.headers['user-agent']) : null,
            method,
            path: url,
            routePattern: `${method} ${routePatternFromPath(url)}`,
            entityCollection,
            entityId,
            statusCode,
            success,
            message: buildMessage(method, url, statusCode, changes),
            error: errorMessage,
            durationMs,
            params: Object.keys(params).length > 0 ? params : undefined,
            query: Object.keys(query).length > 0 ? query : undefined,
            before: before ?? undefined,
            after: after ?? undefined,
            changes,
            meta: success ? summarizeResponse(responseBody) : undefined,
          });
        } catch (error) {
          console.error('[SystemAudit] Failed to record audit log', error);
        }
      })();
    });

    next();
  })();
};
