import type { Model } from 'mongoose';
import * as os from 'node:os';
import { getRequestContext } from '../middlewares/request-context.js';
import type { ISystemLogChange, SystemLogOperation } from '../models/system-log.model.js';

let globalSystemLogModel: Model<any> | null = null;

const MAX_PAYLOAD_CHARS = 16_384;
const MAX_STRING_CHARS = 500;
const MAX_ARRAY_ITEMS = 30;
const MAX_DEPTH = 6;
const REDACTED = '[redacted]';

/**
 * Sensitive field fragments (matched as substrings, CVH-style) so secrets never
 * reach the audit trail even when they arrive under an unexpected key name.
 */
const SENSITIVE_KEY_FRAGMENTS = [
  'password',
  'passhash',
  'pass_hash',
  'pin',
  'otp',
  'token',
  'secret',
  'api_key',
  'apikey',
  'authorization',
  'cookie',
  'session',
  'credential',
  'private_key',
  'privatekey',
  'code_hash',
  'codehash',
];

/** Maps the coarse operation enum to the fine-grained action stored alongside it. */
const ACTION_BY_OPERATION: Record<SystemLogOperation, string> = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LOGIN: 'login',
  LOGOUT: 'logout',
  CRON: 'cron',
};

export interface SystemLogInput {
  operation: SystemLogOperation;
  key: string;
  action?: string | null;
  data?: unknown;
  existingData?: unknown;
  actorId?: unknown;
  actorRole?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  organizationId?: unknown;
  ip?: string | null;
  userAgent?: string | null;
  method?: string | null;
  path?: string | null;
  routePattern?: string | null;
  entityCollection?: string | null;
  entityId?: string | null;
  message?: string | null;
  error?: string | null;
  statusCode?: number;
  success?: boolean;
  durationMs?: number | null;
  params?: unknown;
  query?: unknown;
  before?: unknown;
  after?: unknown;
  changes?: ISystemLogChange[];
  meta?: unknown;
}

export const setSystemLogModel = (model: Model<any>) => {
  globalSystemLogModel = model;
};

const getServerIpAddress = (): string => {
  try {
    const interfaces = os.networkInterfaces();
    for (const devName in interfaces) {
      const iface = interfaces[devName];
      if (!iface) continue;
      for (const alias of iface) {
        if (
          alias.family === 'IPv4' &&
          alias.address !== '127.0.0.1' &&
          !alias.internal &&
          !alias.address.startsWith('169.254.')
        ) {
          return alias.address;
        }
      }
    }
    for (const devName in interfaces) {
      const iface = interfaces[devName];
      if (!iface) continue;
      for (const alias of iface) {
        if (alias.family === 'IPv4' && !alias.internal) return alias.address;
      }
    }
  } catch {
    // ignore
  }
  return '0.0.0.0';
};

const toPlain = (value: unknown) => {
  if (value && typeof (value as any).toObject === 'function') {
    return (value as any).toObject();
  }
  return value;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isSensitiveKey = (key: string): boolean => {
  const lower = key.toLowerCase();
  return SENSITIVE_KEY_FRAGMENTS.some((fragment) => lower.includes(fragment));
};

const truncateText = (value: string): string =>
  value.length > MAX_STRING_CHARS ? `${value.slice(0, MAX_STRING_CHARS)}…[truncated]` : value;

/**
 * Recursively sanitizes a value for storage: redacts sensitive keys, truncates long
 * strings/arrays, and guards against cycles and excessive depth.
 */
const redact = (value: unknown, seen: WeakSet<object> = new WeakSet(), depth = 0): unknown => {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') {
    return typeof value === 'string' ? truncateText(value) : value;
  }
  if (value instanceof Date) return value;
  if (Buffer.isBuffer(value)) return `[buffer ${value.length} bytes]`;
  if (depth > MAX_DEPTH) return '[depth-limit]';
  if (typeof (value as any).toHexString === 'function') return value;
  if (seen.has(value as object)) return '[circular]';
  seen.add(value as object);

  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ARRAY_ITEMS);
    return items.map((item) => redact(item, seen, depth + 1));
  }

  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    result[key] = isSensitiveKey(key) ? REDACTED : redact(item, seen, depth + 1);
  }
  return result;
};

const stableStringify = (value: unknown): string => {
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return String(value);
  }
};

const capPayload = (value: unknown): unknown => {
  const json = stableStringify(value);
  if (json.length <= MAX_PAYLOAD_CHARS) return value;
  return {
    _truncated: true,
    size: json.length,
    note: 'Payload exceeded the system log size limit.',
  };
};

const IGNORED_DIFF_KEYS = new Set([
  '__v',
  'id',
  '_id',
  'updated_at',
  'updatedAt',
  'created_at',
  'createdAt',
]);

const changedFields = (source: Record<string, unknown>, comparison: Record<string, unknown>) => {
  const changed: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (IGNORED_DIFF_KEYS.has(key)) continue;
    if (!(key in comparison)) continue;
    if (stableStringify(source[key]) !== stableStringify(comparison[key])) {
      changed[key] = source[key];
    }
  }
  return changed;
};

const buildOperationData = ({
  operation,
  data,
  existingData,
}: {
  operation: SystemLogOperation;
  data: unknown;
  existingData: unknown;
}) => {
  const next = toPlain(data);
  const previous = toPlain(existingData);

  if (operation === 'UPDATE' && existingData !== undefined) {
    if (!isPlainObject(next) || !isPlainObject(previous)) {
      return next ?? previous ?? null;
    }
    const oldData = changedFields(previous, next);
    const updatedData = changedFields(next, previous);
    if (!Object.keys(oldData).length && !Object.keys(updatedData).length) {
      return next;
    }
    if (previous._id !== undefined && oldData._id === undefined) {
      oldData._id = previous._id;
    }
    return { oldData, updatedData };
  }

  return next ?? null;
};

const toObjectId = (value: unknown) => {
  if (value === null || value === undefined || value === '') return null;
  const str = String(value);
  return /^[0-9a-fA-F]{24}$/.test(str) ? str : null;
};

/**
 * Normalizes a raw MongoDB document into a JSON-friendly snapshot for before/after
 * comparisons (ObjectId → string, Date → ISO string, `_id` → `id`).
 */
export const cleanSnapshot = (doc: Record<string, any> | null | undefined) => {
  if (!doc || typeof doc !== 'object') return null;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(doc)) {
    if (key === '__v') continue;
    if (key === '_id') {
      out.id = String(value);
      continue;
    }
    if (value && typeof value === 'object') {
      if (typeof (value as any).toString === 'function' && (value as any)._bsontype) {
        out[key] = String(value);
      } else if (value instanceof Date) {
        out[key] = value.toISOString();
      } else if (Array.isArray(value)) {
        out[key] = value.map((item) =>
          item && typeof item === 'object' && (item as any)._bsontype ? String(item) : item,
        );
      } else {
        out[key] = value;
      }
    } else {
      out[key] = value;
    }
  }
  return out;
};

/**
 * Field-level diff between two snapshots, mirroring the CVH audit behaviour:
 * create (no before), delete (no after), update (field diffs), or payload fallback.
 */
export const diffSnapshots = (
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
  fallbackPayload?: Record<string, unknown> | null,
): ISystemLogChange[] => {
  const rows: ISystemLogChange[] = [];

  if (!before && after) {
    for (const [field, to] of Object.entries(after)) {
      if (IGNORED_DIFF_KEYS.has(field)) continue;
      rows.push({ field, from: null, to });
    }
    return rows;
  }

  if (before && after === null) {
    for (const [field, from] of Object.entries(before)) {
      if (IGNORED_DIFF_KEYS.has(field)) continue;
      rows.push({ field, from, to: null });
    }
    return rows;
  }

  if (before && after) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const field of keys) {
      if (IGNORED_DIFF_KEYS.has(field)) continue;
      const from = before[field];
      const to = after[field];
      if (stableStringify(from ?? null) !== stableStringify(to ?? null)) {
        rows.push({ field, from: from ?? null, to: to ?? null });
      }
    }
    return rows;
  }

  if (before && fallbackPayload && typeof fallbackPayload === 'object') {
    for (const [field, to] of Object.entries(fallbackPayload)) {
      if (IGNORED_DIFF_KEYS.has(field) || field.startsWith('_')) continue;
      const from = before[field];
      if (stableStringify(from ?? null) !== stableStringify(to ?? null)) {
        rows.push({ field, from: from ?? null, to });
      }
    }
  }

  return rows;
};

const writeLog = async (input: SystemLogInput) => {
  if (!globalSystemLogModel) return;

  const context = getRequestContext();
  const actorId = toObjectId(input.actorId ?? context?.actor_id);
  const organizationId = toObjectId(input.organizationId ?? context?.organization_id);
  const actorRole = input.actorRole ?? context?.actor_role ?? null;
  const ip = input.ip ?? context?.ip ?? getServerIpAddress();

  const operationData = buildOperationData({
    operation: input.operation,
    data: input.data,
    existingData: input.existingData,
  });

  const durationMs =
    input.durationMs ??
    (typeof context?.started_at === 'number' ? Math.max(0, Date.now() - context.started_at) : null);

  const action = input.action?.trim() || ACTION_BY_OPERATION[input.operation] || null;

  await globalSystemLogModel.create({
    operation: input.operation,
    action,
    operation_by: actorId,
    actor_role: actorRole,
    user_email: input.userEmail ? String(input.userEmail).toLowerCase() : null,
    user_name: input.userName ? String(input.userName) : null,
    organization_id: organizationId,
    key: input.key,
    operation_data: [capPayload(redact(operationData))],
    ip_address: ip,
    user_agent: input.userAgent ? truncateText(String(input.userAgent)) : null,
    method: input.method ?? context?.method ?? null,
    path: input.path ?? context?.path ?? null,
    route_pattern: input.routePattern ?? null,
    entity_collection: input.entityCollection ?? null,
    entity_id: input.entityId ?? null,
    status_code: input.statusCode ?? 200,
    success: input.success ?? true,
    message: input.message ?? null,
    error: input.error ?? null,
    duration_ms: durationMs,
    params: input.params === undefined ? null : capPayload(redact(input.params)),
    query: input.query === undefined ? null : capPayload(redact(input.query)),
    before: input.before === undefined ? null : capPayload(redact(input.before)),
    after: input.after === undefined ? null : capPayload(redact(input.after)),
    changes: Array.isArray(input.changes) ? input.changes : [],
    meta: input.meta === undefined ? null : capPayload(redact(input.meta)),
  });
};

/**
 * Best-effort audit writer. A logging failure must never break the request it describes.
 */
export const systemLog = async (input: SystemLogInput): Promise<void> => {
  try {
    await writeLog(input);
  } catch (error) {
    console.error(`[SystemLog] Failed to record ${input.operation} ${input.key}`, error);
  }
};
