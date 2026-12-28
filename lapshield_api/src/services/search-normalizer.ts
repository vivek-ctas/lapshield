import {
  deriveIsPrivacy,
  normalizeModelNumber,
  parseScreenSize,
  SYNONYM_GROUPS,
} from '../config/catalog-constants.js';

/**
 * Normalises raw text for search indexing and querying (§3.3):
 * - lowercase, strip diacritics
 * - strip inch / in / -inch / quotes after numbers (e.g. 13.3" -> 13.3)
 * - collapse separators inside alphanumeric model tokens (A-3114 -> a3114)
 * - keep decimal points between digits
 */
export function normalizeText(input: string): string {
  return String(input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/(\d+(?:\.\d+)?)\s*(?:-?\s*inches?|-?\s*inch|-?\s*in\b|["″”'])/gi, '$1')
    .replace(/([a-z0-9])[-_/](?=[a-z0-9])/gi, (match, prev, offset, str) => {
      // Keep decimal dots untouched; only collapse hyphens/slashes/underscores between alphanumerics
      const next = str[offset + match.length];
      if (/\d/.test(prev) && /\d/.test(next) && match.endsWith('-')) return '';
      return prev;
    })
    .replace(/[^a-z0-9.\s]+/g, ' ')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeQuery(input: string): string[] {
  const norm = normalizeText(input);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}

/**
 * Damerau-Levenshtein distance (adjacent transposition counts as 1 edit).
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 2) return 3; // early exit for §3.3 max distance 2

  const cols = n + 1;
  const dp = new Int32Array((m + 1) * cols);
  for (let i = 0; i <= m; i += 1) dp[i * cols] = i;
  for (let j = 0; j <= n; j += 1) dp[j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        (dp[(i - 1) * cols + j] ?? 0) + 1,
        (dp[i * cols + (j - 1)] ?? 0) + 1,
        (dp[(i - 1) * cols + (j - 1)] ?? 0) + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, (dp[(i - 2) * cols + (j - 2)] ?? 0) + 1);
      }
      dp[i * cols + j] = val;
    }
  }
  return dp[m * cols + n] ?? 3;
}

const SYNONYM_LOOKUP = (() => {
  const map = new Map<string, string[]>();
  for (const group of SYNONYM_GROUPS) {
    const normalized = group.map((t) => normalizeText(t)).filter(Boolean);
    for (const term of normalized) {
      map.set(term, normalized);
    }
  }
  return map;
})();

export function expandSynonyms(textOrTokens: string[]): string[] {
  const out = new Set<string>();
  const joined = textOrTokens.join(' ');
  for (const [phrase, equivalents] of SYNONYM_LOOKUP.entries()) {
    if (joined.includes(phrase) || textOrTokens.includes(phrase)) {
      for (const eq of equivalents) {
        for (const tok of eq.split(' ')) {
          if (tok) out.add(tok);
        }
        out.add(eq.replace(/\s+/g, ''));
      }
    }
  }
  return Array.from(out);
}

export function buildProductSearchFields(
  product: {
    name?: string;
    subtitle?: string;
    brand?: string;
    device_name?: string;
    series?: string;
    model_numbers?: string[];
    model_years?: number[];
    size?: string;
    screen_size?: number;
    product_type?: string;
    finish?: string;
    device_type?: string;
    tags?: string[];
    search_keywords?: string[];
  },
  brandAliases: string[] = [],
): { search_text: string; search_tokens: string[] } {
  const tokens = new Set<string>();

  const addPhrase = (val?: string) => {
    if (!val) return;
    // Strip aspect ratios (e.g. 16:9, 16:10, 3:2) so they don't emit bare numeric
    // tokens like `16` or `9` that collide with screen-size queries (§11.1).
    const withoutAspect = String(val).replace(/\b\d{1,2}\s*:\s*\d{1,2}\b/g, ' ');
    const norm = normalizeText(withoutAspect);
    if (!norm) return;
    const parts = norm.split(' ').filter(Boolean);
    for (const p of parts) tokens.add(p);
    if (parts.length > 1 && parts.length <= 4) {
      tokens.add(parts.join(''));
    }
  };

  addPhrase(product.name);
  addPhrase(product.subtitle);
  addPhrase(product.brand);
  for (const alias of brandAliases) addPhrase(alias);
  addPhrase(product.device_name);
  addPhrase(product.series);
  addPhrase(product.product_type);
  addPhrase(product.finish);
  addPhrase(product.device_type);

  for (const m of product.model_numbers || []) {
    const clean = normalizeModelNumber(m).toLowerCase();
    if (clean) tokens.add(clean);
  }
  for (const y of product.model_years || []) {
    if (Number.isFinite(y)) tokens.add(String(y));
  }

  const numericSize = product.screen_size ?? parseScreenSize(product.size);
  if (numericSize !== undefined) {
    tokens.add(String(numericSize));
    tokens.add(String(Math.floor(numericSize)));
  }
  if (product.size) addPhrase(product.size);

  if (deriveIsPrivacy(product.product_type)) {
    addPhrase('privacy screen');
    addPhrase('privacy filter');
    addPhrase('anti spy');
  }

  for (const tag of product.tags || []) addPhrase(tag);
  for (const kw of product.search_keywords || []) addPhrase(kw);

  const tokenList = Array.from(tokens);
  for (const syn of expandSynonyms(tokenList)) {
    tokens.add(syn);
  }

  const allTokens = Array.from(tokens);
  return {
    search_text: allTokens.join(' '),
    search_tokens: allTokens,
  };
}
