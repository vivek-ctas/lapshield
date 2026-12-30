const MAX_SUMMARY_LENGTH = 500;
const JWT_SHAPE = /\b[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
const SECRET_PAIR =
  /((?:secret|token|otp|password|passwd|pin|api[_-]?key|authorization|auth)["']?\s*[:=]\s*["']?)([^\s"',}]+)/gi;
const UUID = /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g;
const OBJECT_ID = /\b[0-9a-fA-F]{24}\b/g;
const ABSOLUTE_PATH =
  /(?:\bfile:\/\/\/?|\b[A-Za-z]:\\|\/(?:home|Users|var|usr|opt|root|etc|srv|mnt|tmp|workspace|builds)\/)[^\s"',)]*/g;
const RELATIVE_ANCHOR = /(?:^|\/)((?:src|tests?|dist|lib|config|scripts|packages|server)\/.+)$/;
const FRAME = /at\s+(?:\S+\s+\()?([^()\s]+?):(\d+)(?::\d+)?\)?/;

const safeStringify = (value: unknown): string => {
  if (typeof value === 'string') return value;
  const seen = new WeakSet();
  try {
    return JSON.stringify(value, (_key, currentValue) => {
      if (currentValue instanceof Error) {
        return {
          name: currentValue.name,
          message: currentValue.message,
          stack: currentValue.stack,
        };
      }
      if (typeof currentValue === 'object' && currentValue !== null) {
        if (seen.has(currentValue)) return '[Circular]';
        seen.add(currentValue);
      }
      return currentValue;
    });
  } catch {
    return String(value);
  }
};

const toRelativePath = (input: string): string => {
  const normalized = input.replace(/\\/g, '/').trim();
  if (!normalized) return '';
  if (/^node:/i.test(normalized)) return '[internal]';
  const anchored = normalized.match(RELATIVE_ANCHOR);
  if (anchored?.[1]) return anchored[1];
  return normalized.split('/').pop() || '[path]';
};

const firstAppFrame = (stack: unknown): string | null => {
  if (typeof stack !== 'string') return null;
  for (const line of stack.split('\n')) {
    if (/node_modules|node:internal/i.test(line)) continue;
    const match = line.match(FRAME);
    if (!match?.[1]) continue;
    const relative = toRelativePath(match[1]);
    if (!relative || relative === '[internal]' || relative === '[path]') continue;
    return `${relative}:${match[2]}`;
  }
  return null;
};

const coerceError = (value: unknown): { message: string; stack?: string } => {
  if (value instanceof Error) {
    return { message: value.message || value.name || String(value), stack: value.stack };
  }
  if (typeof value === 'object' && value !== null) {
    const obj = value as Record<string, unknown>;
    const message =
      (typeof obj.message === 'string' && obj.message) ||
      (typeof obj.error === 'string' && obj.error) ||
      '';
    const stack = typeof obj.stack === 'string' ? obj.stack : undefined;
    if (message || stack) {
      const name = typeof obj.name === 'string' ? obj.name : '';
      const prefixed =
        name && name !== 'Error' && !message.startsWith(name) ? `${name}: ${message}` : message;
      return { message: prefixed || name, stack };
    }
    return { message: safeStringify(value) };
  }
  const raw = String(value ?? '').trim();
  if (!raw) return { message: '' };
  if (raw.startsWith('{') || raw.startsWith('[')) {
    try {
      return coerceError(JSON.parse(raw));
    } catch {
      // fall through
    }
  }
  return { message: raw };
};

const scrub = (text: string): string =>
  text
    .replace(BEARER, 'Bearer [redacted]')
    .replace(JWT_SHAPE, '[redacted-jwt]')
    .replace(SECRET_PAIR, '$1[redacted]')
    .replace(UUID, '[redacted-uuid]')
    .replace(OBJECT_ID, '[redacted-id]')
    .replace(ABSOLUTE_PATH, (match) => toRelativePath(match));

/**
 * Scrub an error payload into a short, secret-free summary safe to store.
 * Absolute server paths are removed while project-relative paths are preserved.
 */
export const scrubSensitiveText = (value: unknown): string => {
  const { message, stack } = coerceError(value);
  const frame = firstAppFrame(stack);
  const text = frame ? `${message} at ${frame}` : message;
  const cleaned = scrub(text).replace(/\s+/g, ' ').trim();
  if (cleaned.length <= MAX_SUMMARY_LENGTH) return cleaned || 'Unknown error';
  return `${cleaned.slice(0, MAX_SUMMARY_LENGTH - 1)}…`;
};
