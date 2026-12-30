import { Product } from '../models/product.model.js';
import { Brand } from '../models/brand.model.js';
import { Category, type ICategory } from '../models/category.model.js';
import { Device } from '../models/device.model.js';
import { logger } from '../config/logger.js';
import { deriveIsPrivacy, parseScreenSize } from '../config/catalog-constants.js';
import {
  buildProductSearchFields,
  damerauLevenshtein,
  normalizeText,
  tokenizeQuery,
} from './search-normalizer.js';

export interface SlimCardProduct {
  id: string;
  slug: string;
  name: string;
  subtitle?: string;
  ribbon?: string;
  price: number;
  compare_at_price?: number;
  image: string;
  size: string;
  screen_size?: number;
  product_type?: string;
  is_privacy: boolean;
  device_type: 'laptop' | 'tablet' | 'mobile';
  brand?: string;
  device_name?: string;
  series?: string;
  model_numbers: string[];
  model_years: number[];
  aspect_ratio?: string;
  finish?: string;
  is_available: boolean;
  created_at: Date;
  category_ids: string[];
}

interface IndexedProduct extends SlimCardProduct {
  tokens: Set<string>;
  tokenList: string[];
  modelTokensLower: string[];
  yearSet: Set<string>;
  normBrand: string;
  normDevice: string;
}

export interface CategoryTreeNode {
  id: string;
  name: string;
  slug: string;
  level: number;
  product_count: number;
  children: CategoryTreeNode[];
}

interface CatalogSnapshot {
  builtAt: number;
  products: IndexedProduct[];
  vocab: Map<string, Set<number>>;
  sortedTokens: string[];
  identityVocab: Map<string, Set<number>>;
  identitySortedTokens: string[];
  alphaTokens: string[];
  brands: Array<{ id: string; name: string; slug: string; aliases: string[] }>;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    parent_id: string | null;
    level: number;
  }>;
}

const SNAPSHOT_TTL_MS = 60_000;
const AUTOCOMPLETE_CACHE_TTL_MS = 60_000;
const AUTOCOMPLETE_CACHE_MAX = 200;

let cachedSnapshot: CatalogSnapshot | null = null;
let inFlightBuild: Promise<CatalogSnapshot> | null = null;
const autocompleteCache = new Map<string, { at: number; payload: any }>();

export function invalidateCatalogSnapshot() {
  cachedSnapshot = null;
  autocompleteCache.clear();
}

async function buildSnapshot(): Promise<CatalogSnapshot> {
  const [allRawProducts, allBrands, rawCategories, allRawDevices] = await Promise.all([
    Product.find({ status: 1 })
      .sort({ created_at: -1 })
      .select(
        'slug name subtitle ribbon price compare_at_price images size screen_size product_type is_privacy device_type brand device_name series model_numbers model_years aspect_ratio finish tags search_keywords category_ids search_tokens is_available created_at',
      )
      .lean(),
    Brand.find().sort({ name: 1 }).lean(),
    Category.find({ status: 1 }).sort({ level: 1, name: 1 }).lean(),
    Device.find({ status: 1 }).lean(),
  ]);

  const inactiveBrandSet = new Set(
    allBrands.filter((b: any) => b.status === 0).map((b: any) => String(b.name).toLowerCase()),
  );
  const rawBrands = allBrands.filter((b: any) => b.status === 1);
  const rawProducts = allRawProducts.filter(
    (p: any) => !p.brand || !inactiveBrandSet.has(String(p.brand).toLowerCase()),
  );
  const rawDevices = allRawDevices.filter(
    (d: any) => !d.brand || !inactiveBrandSet.has(String(d.brand).toLowerCase()),
  );

  const brandAliases = new Map<string, string[]>();
  const brands = rawBrands.map((b: any) => {
    brandAliases.set(String(b.name).toLowerCase(), b.aliases || []);
    return {
      id: String(b._id),
      name: b.name,
      slug: b.slug,
      aliases: b.aliases || [],
    };
  });

  const vocab = new Map<string, Set<number>>();
  const identityVocab = new Map<string, Set<number>>();
  const products: IndexedProduct[] = [];

  for (let i = 0; i < rawProducts.length; i += 1) {
    const p: any = rawProducts[i];
    const screenSize = p.screen_size ?? parseScreenSize(p.size);
    const isPrivacy =
      typeof p.is_privacy === 'boolean' ? p.is_privacy : deriveIsPrivacy(p.product_type);
    const bAliases = p.brand ? brandAliases.get(String(p.brand).toLowerCase()) || [] : [];

    // Compute tokens from current product fields + current brand aliases so brand-alias
    // edits and normalizer changes apply on snapshot rebuild without requiring a backfill.
    const tokenSource = buildProductSearchFields(
      {
        name: p.name,
        subtitle: p.subtitle,
        brand: p.brand,
        device_name: p.device_name,
        series: p.series,
        model_numbers: p.model_numbers,
        model_years: p.model_years,
        size: p.size,
        screen_size: screenSize,
        product_type: p.product_type,
        finish: p.finish,
        device_type: p.device_type,
        tags: p.tags,
        search_keywords: p.search_keywords,
      },
      bAliases,
    ).search_tokens;

    const tokenSet = new Set<string>(tokenSource);
    for (const tok of tokenSet) {
      let set = vocab.get(tok);
      if (!set) {
        set = new Set<number>();
        vocab.set(tok, set);
      }
      set.add(i);
    }

    // Identity tokens (brand name, device, series, model numbers) drive prefix completion
    // so `pro`/`mac`/`a31` complete model & brand terms, not subtitle words like `protects`.
    const identityFields = buildProductSearchFields(
      {
        brand: p.brand,
        device_name: p.device_name,
        series: p.series,
        model_numbers: p.model_numbers,
      },
      [],
    ).search_tokens;
    for (const tok of new Set(identityFields)) {
      let set = identityVocab.get(tok);
      if (!set) {
        set = new Set<number>();
        identityVocab.set(tok, set);
      }
      set.add(i);
    }

    products.push({
      id: String(p._id),
      slug: p.slug,
      name: p.name,
      subtitle: p.subtitle,
      ribbon: p.ribbon,
      price: p.price,
      compare_at_price: p.compare_at_price,
      image: p.images?.[0]?.url || '',
      size: p.size,
      screen_size: screenSize,
      product_type: p.product_type,
      is_privacy: isPrivacy,
      device_type: p.device_type || 'laptop',
      brand: p.brand || '',
      device_name: p.device_name || '',
      series: p.series || '',
      model_numbers: Array.isArray(p.model_numbers) ? p.model_numbers : [],
      model_years: Array.isArray(p.model_years) ? p.model_years : [],
      aspect_ratio: p.aspect_ratio || '',
      finish: p.finish || '',
      is_available: p.is_available !== false,
      created_at: p.created_at,
      category_ids: Array.isArray(p.category_ids) ? p.category_ids.map(String) : [],
      tokens: tokenSet,
      tokenList: Array.from(tokenSet),
      modelTokensLower: (Array.isArray(p.model_numbers) ? p.model_numbers : []).map((m: string) =>
        String(m).toLowerCase(),
      ),
      yearSet: new Set((Array.isArray(p.model_years) ? p.model_years : []).map(String)),
      normBrand: normalizeText(p.brand || ''),
      normDevice: normalizeText(p.device_name || ''),
    });
  }

  // Enrich product search tokens with linked Device Compatibility Database entries
  const productIndexById = new Map<string, number>();
  products.forEach((p, idx) => productIndexById.set(p.id, idx));

  for (const dev of rawDevices as any[]) {
    const linkedIds: string[] = Array.isArray(dev.compatible_product_ids)
      ? dev.compatible_product_ids.map(String)
      : [];
    if (!linkedIds.length) continue;
    const bAliases = dev.brand ? brandAliases.get(String(dev.brand).toLowerCase()) || [] : [];
    const devTokens = buildProductSearchFields(
      {
        brand: dev.brand,
        device_name: dev.device_name,
        series: dev.series,
        model_numbers: dev.model_number ? [dev.model_number] : [],
        model_years: dev.model_years,
        screen_size: dev.screen_size,
        device_type: dev.device_type,
      },
      bAliases,
    ).search_tokens;

    for (const pid of linkedIds) {
      const idx = productIndexById.get(pid);
      if (idx === undefined) continue;
      const prod = products[idx]!;
      for (const tok of devTokens) {
        prod.tokens.add(tok);
        let set = vocab.get(tok);
        if (!set) {
          set = new Set<number>();
          vocab.set(tok, set);
        }
        set.add(idx);

        let idSet = identityVocab.get(tok);
        if (!idSet) {
          idSet = new Set<number>();
          identityVocab.set(tok, idSet);
        }
        idSet.add(idx);
      }
      if (dev.model_number) {
        const lowerM = String(dev.model_number).toLowerCase();
        if (!prod.modelTokensLower.includes(lowerM)) {
          prod.modelTokensLower.push(lowerM);
        }
      }
      prod.tokenList = Array.from(prod.tokens);
    }
  }

  const sortedTokens = Array.from(vocab.keys()).sort();
  const identitySortedTokens = Array.from(identityVocab.keys()).sort();
  const alphaTokens = sortedTokens.filter((t) => /^[a-z]{4,}$/.test(t));

  const categories = (rawCategories as ICategory[]).map((c: any) => ({
    id: String(c._id),
    name: c.name,
    slug: c.slug,
    parent_id: c.parent_id ? String(c.parent_id) : null,
    level: c.level ?? 0,
  }));

  return {
    builtAt: Date.now(),
    products,
    vocab,
    sortedTokens,
    identityVocab,
    identitySortedTokens,
    alphaTokens,
    brands,
    categories,
  };
}

export async function getCatalogSnapshot(): Promise<CatalogSnapshot> {
  if (cachedSnapshot && Date.now() - cachedSnapshot.builtAt < SNAPSHOT_TTL_MS) {
    return cachedSnapshot;
  }
  if (!inFlightBuild) {
    inFlightBuild = buildSnapshot()
      .then((snap) => {
        cachedSnapshot = snap;
        return snap;
      })
      .finally(() => {
        inFlightBuild = null;
      });
  }
  return inFlightBuild;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function binarySearchPrefix(sortedTokens: string[], prefix: string): string[] {
  let lo = 0;
  let hi = sortedTokens.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((sortedTokens[mid] ?? '') < prefix) lo = mid + 1;
    else hi = mid - 1;
  }
  const matches: string[] = [];
  for (let i = lo; i < sortedTokens.length && matches.length < 60; i += 1) {
    const tok = sortedTokens[i] ?? '';
    if (!tok.startsWith(prefix)) break;
    matches.push(tok);
  }
  return matches;
}

interface TokenMatchResult {
  matchedIndices: Map<number, number>; // productIndex -> score
  didYouMeanTerm?: string;
}

function matchSingleToken(snap: CatalogSnapshot, qTok: string): TokenMatchResult {
  const scores = new Map<number, number>();
  const addScore = (idx: number, pts: number) => {
    const prev = scores.get(idx) ?? 0;
    if (pts > prev) scores.set(idx, pts);
  };

  // 1. Exact token match (score 10)
  const exactSet = snap.vocab.get(qTok);
  if (exactSet) {
    for (const idx of exactSet) addScore(idx, 10);
  }

  // 2. Size / year rule (score 8)
  if (/^\d{4}$/.test(qTok) && (qTok.startsWith('19') || qTok.startsWith('20'))) {
    for (let i = 0; i < snap.products.length; i += 1) {
      if (snap.products[i]?.yearSet.has(qTok)) addScore(i, 8);
    }
  } else if (/^\d+(?:\.\d+)?$/.test(qTok)) {
    const num = Number(qTok);
    const isInt = !qTok.includes('.');
    for (let i = 0; i < snap.products.length; i += 1) {
      const sz = snap.products[i]?.screen_size;
      if (sz === undefined) continue;
      if (isInt ? Math.floor(sz) === num : sz === num) {
        addScore(i, 8);
      }
    }
  }

  // 3. Prefix match (>= 2 chars, score 7) on brand/device/series/model identity tokens,
  // so `pro` never prefix-matches `protector`/`protects` and breaks `Macbook Pro` AND matching.
  if (qTok.length >= 2) {
    const prefixTokens = binarySearchPrefix(snap.identitySortedTokens, qTok);
    for (const pt of prefixTokens) {
      if (pt === qTok) continue;
      const set = snap.identityVocab.get(pt);
      if (set) {
        for (const idx of set) addScore(idx, 7);
      }
    }
  }

  // 4. Substring inside model-like tokens (>= 3 chars with a digit, score 5)
  if (qTok.length >= 3 && /\d/.test(qTok)) {
    for (let i = 0; i < snap.products.length; i += 1) {
      const prod = snap.products[i];
      if (!prod) continue;
      for (const mTok of prod.modelTokensLower) {
        if (mTok.includes(qTok)) {
          addScore(i, 5);
          break;
        }
      }
    }
  }

  // 5. Typo tolerance: Damerau-Levenshtein ONLY for alphabetic tokens >= 4 chars when no exact/prefix hit
  let didYouMeanTerm: string | undefined;
  if (scores.size === 0 && /^[a-z]{4,}$/.test(qTok)) {
    const maxDist = qTok.length <= 5 ? 1 : 2;
    let bestDist = maxDist + 1;
    let bestTok = '';
    for (const cand of snap.alphaTokens) {
      if (Math.abs(cand.length - qTok.length) > maxDist) continue;
      const dist = damerauLevenshtein(qTok, cand);
      if (dist <= maxDist) {
        const set = snap.vocab.get(cand);
        if (set) {
          for (const idx of set) addScore(idx, 3);
        }
        if (dist < bestDist) {
          bestDist = dist;
          bestTok = cand;
        }
      }
    }
    if (bestTok) didYouMeanTerm = bestTok;
  }

  return { matchedIndices: scores, didYouMeanTerm };
}

function scoreAndRankQuery(
  snap: CatalogSnapshot,
  rawQuery: string,
): {
  indices: number[];
  scores: Map<number, number>;
  relaxed: boolean;
  did_you_mean: string | null;
} {
  const tokens = tokenizeQuery(rawQuery);
  if (tokens.length === 0) {
    return { indices: [], scores: new Map(), relaxed: false, did_you_mean: null };
  }

  // Also try joined adjacent form if 2 tokens (e.g., "mac book" -> "macbook")
  const perToken = tokens.map((tok) => matchSingleToken(snap, tok));
  const dymParts = tokens.map((t, i) => perToken[i]?.didYouMeanTerm || t);
  const hasDym = perToken.some((r) => Boolean(r.didYouMeanTerm));
  const did_you_mean = hasDym ? dymParts.join(' ') : null;

  const combineAnd = (subset: TokenMatchResult[]): Map<number, number> => {
    if (subset.length === 0) return new Map();
    const first = subset[0]!.matchedIndices;
    const combined = new Map<number, number>();
    for (const [idx, baseScore] of first.entries()) {
      let total = baseScore;
      let ok = true;
      for (let k = 1; k < subset.length; k += 1) {
        const sc = subset[k]!.matchedIndices.get(idx);
        if (sc === undefined) {
          ok = false;
          break;
        }
        total += sc;
      }
      if (ok) combined.set(idx, total);
    }
    return combined;
  };

  let combined = combineAnd(perToken);
  let relaxed = false;

  // Joined fallback for e.g. "mac book" -> "macbook"
  if (combined.size === 0 && tokens.length === 2) {
    const joinedMatch = matchSingleToken(snap, tokens.join(''));
    if (joinedMatch.matchedIndices.size > 0) {
      combined = joinedMatch.matchedIndices;
    }
  }

  // Relaxed fallback: drop least informative token (most common) when AND yields 0
  if (combined.size === 0 && perToken.length > 1) {
    let widestIdx = 0;
    let widestSize = -1;
    perToken.forEach((r, idx) => {
      if (r.matchedIndices.size > widestSize) {
        widestSize = r.matchedIndices.size;
        widestIdx = idx;
      }
    });
    const reduced = perToken.filter((_, idx) => idx !== widestIdx);
    const relaxedMap = combineAnd(reduced);
    if (relaxedMap.size > 0) {
      combined = relaxedMap;
      relaxed = true;
    }
  }

  const normQuery = normalizeText(rawQuery);
  const scored = Array.from(combined.entries()).map(([idx, baseScore]) => {
    const p = snap.products[idx]!;
    let bonus = 0;
    for (const tok of tokens) {
      if (p.modelTokensLower.includes(tok)) bonus += baseScore; // exact model number x2
      if (p.normBrand && p.normBrand === tok) bonus += 4;
    }
    if (p.normDevice) {
      const phraseRe = new RegExp(`(?:^|\\s)${escapeRegExp(p.normDevice)}(?:$|\\s)`);
      if (phraseRe.test(normQuery)) {
        // More specific device phrases (e.g. "macbook pro") rank above broader ones ("macbook").
        bonus += Math.min(12, p.normDevice.split(' ').length * 3);
      }
    }
    if (p.is_available) bonus += 1;
    return { idx, total: baseScore + bonus };
  });

  scored.sort((a, b) => b.total - a.total || a.idx - b.idx);
  const scoreMap = new Map(scored.map((s) => [s.idx, s.total]));

  return {
    indices: scored.map((s) => s.idx),
    scores: scoreMap,
    relaxed,
    did_you_mean,
  };
}

function toCardProduct(p: IndexedProduct): SlimCardProduct {
  const {
    tokens: _t,
    tokenList: _tl,
    modelTokensLower: _mtl,
    yearSet: _ys,
    normBrand: _nb,
    normDevice: _nd,
    ...card
  } = p;
  return card;
}

export async function searchAutocomplete(rawQuery: string, limit = 8) {
  const q = rawQuery.trim().slice(0, 80);
  const safeLimit = Math.min(20, Math.max(1, limit));
  const cacheKey = `${q.toLowerCase()}::${safeLimit}`;
  const cached = autocompleteCache.get(cacheKey);
  if (cached && Date.now() - cached.at < AUTOCOMPLETE_CACHE_TTL_MS) {
    return cached.payload;
  }

  try {
    const snap = await getCatalogSnapshot();
    const { indices, relaxed, did_you_mean } = scoreAndRankQuery(snap, q);
    const products = indices.slice(0, safeLimit).map((i) => toCardProduct(snap.products[i]!));

    const normQ = normalizeText(q);
    let categories = snap.categories
      .filter((c) => normalizeText(c.name).includes(normQ) || c.slug.includes(normQ))
      .slice(0, 3)
      .map((c) => ({ id: c.id, name: c.name, slug: c.slug, level: c.level }));

    let brands = snap.brands
      .filter(
        (b) =>
          normalizeText(b.name).includes(normQ) ||
          b.aliases.some((a) => normalizeText(a).includes(normQ)),
      )
      .slice(0, 3)
      .map((b) => ({ id: b.id, name: b.name, slug: b.slug }));

    // No match at all: still return popular brand/category suggestions (§11.1 `xyzzy` row)
    if (products.length === 0 && categories.length === 0 && brands.length === 0) {
      categories = snap.categories
        .filter((c) => c.level <= 1)
        .slice(0, 3)
        .map((c) => ({ id: c.id, name: c.name, slug: c.slug, level: c.level }));
      brands = snap.brands.slice(0, 3).map((b) => ({ id: b.id, name: b.name, slug: b.slug }));
    }

    const payload = {
      products,
      categories,
      brands,
      did_you_mean,
      relaxed,
    };

    if (autocompleteCache.size >= AUTOCOMPLETE_CACHE_MAX) {
      const oldestKey = autocompleteCache.keys().next().value;
      if (oldestKey) autocompleteCache.delete(oldestKey);
    }
    autocompleteCache.set(cacheKey, { at: Date.now(), payload });
    return payload;
  } catch (err) {
    logger.error(`[SEARCH] Snapshot fallback triggered: ${(err as Error).message}`);
    const fallbackDocs = await Product.find({ status: 1 })
      .sort({ created_at: -1 })
      .limit(50)
      .select(
        'slug name subtitle ribbon price compare_at_price images size screen_size product_type is_privacy device_type brand device_name series model_numbers model_years aspect_ratio finish is_available created_at category_ids',
      )
      .lean();
    const qLower = q.toLowerCase();
    const matched = fallbackDocs
      .filter(
        (p: any) =>
          String(p.name).toLowerCase().includes(qLower) ||
          String(p.brand || '')
            .toLowerCase()
            .includes(qLower),
      )
      .slice(0, safeLimit)
      .map((p: any) => ({
        id: String(p._id),
        slug: p.slug,
        name: p.name,
        subtitle: p.subtitle,
        ribbon: p.ribbon,
        price: p.price,
        compare_at_price: p.compare_at_price,
        image: p.images?.[0]?.url || '',
        size: p.size,
        screen_size: p.screen_size,
        product_type: p.product_type,
        is_privacy: Boolean(p.is_privacy),
        device_type: p.device_type || 'laptop',
        brand: p.brand || '',
        device_name: p.device_name || '',
        series: p.series || '',
        model_numbers: p.model_numbers || [],
        model_years: p.model_years || [],
        aspect_ratio: p.aspect_ratio || '',
        finish: p.finish || '',
        is_available: p.is_available !== false,
        created_at: p.created_at,
        category_ids: (p.category_ids || []).map(String),
      }));

    return {
      products: matched,
      categories: [],
      brands: [],
      did_you_mean: null,
      relaxed: false,
    };
  }
}

export interface CatalogQueryParams {
  q?: string;
  category?: string;
  brand?: string[];
  device?: string[];
  model_number?: string[];
  series?: string[];
  size?: string[];
  year?: number[];
  aspect_ratio?: string[];
  type?: string[];
  finish?: string[];
  privacy?: boolean;
  availability?: 'in_stock' | 'out_of_stock';
  device_type?: string[];
  min_price?: number;
  max_price?: number;
  sort?: string;
  page: number;
  limit: number;
}

export async function queryCatalog(params: CatalogQueryParams) {
  const snap = await getCatalogSnapshot();
  let candidateIndices: number[];
  let relevanceScores = new Map<number, number>();
  let relaxed = false;
  let did_you_mean: string | null = null;

  if (params.q && params.q.trim().length >= 1) {
    const searchRes = scoreAndRankQuery(snap, params.q);
    candidateIndices = searchRes.indices;
    relevanceScores = searchRes.scores;
    relaxed = searchRes.relaxed;
    did_you_mean = searchRes.did_you_mean;
  } else {
    candidateIndices = snap.products.map((_, idx) => idx);
  }

  const categoryIdBySlug = new Map(snap.categories.map((c) => [c.slug, c.id]));
  const targetCategoryId = params.category
    ? categoryIdBySlug.get(params.category.toLowerCase()) || params.category
    : undefined;

  type FilterKey =
    | 'category'
    | 'brand'
    | 'device'
    | 'model_number'
    | 'series'
    | 'size'
    | 'year'
    | 'aspect_ratio'
    | 'type'
    | 'finish'
    | 'privacy'
    | 'availability'
    | 'device_type'
    | 'price';

  const matchesProduct = (p: IndexedProduct, skip?: FilterKey): boolean => {
    if (skip !== 'category' && targetCategoryId) {
      if (!p.category_ids.includes(targetCategoryId)) return false;
    }
    if (skip !== 'brand' && params.brand?.length) {
      const set = new Set(params.brand.map((v) => v.toLowerCase()));
      if (!set.has((p.brand || '').toLowerCase())) return false;
    }
    if (skip !== 'device' && params.device?.length) {
      const set = new Set(params.device.map((v) => v.toLowerCase()));
      if (!set.has((p.device_name || '').toLowerCase())) return false;
    }
    if (skip !== 'model_number' && params.model_number?.length) {
      const set = new Set(params.model_number.map((v) => v.toUpperCase()));
      if (!p.model_numbers.some((m) => set.has(m.toUpperCase()))) return false;
    }
    if (skip !== 'series' && params.series?.length) {
      const set = new Set(params.series.map((v) => v.toLowerCase()));
      if (!set.has((p.series || '').toLowerCase())) return false;
    }
    if (skip !== 'size' && params.size?.length) {
      const set = new Set(params.size.map((v) => v.trim()));
      const pSize = p.screen_size !== undefined ? String(p.screen_size) : p.size;
      if (!set.has(pSize) && !set.has(p.size)) return false;
    }
    if (skip !== 'year' && params.year?.length) {
      const set = new Set(params.year);
      if (!p.model_years.some((y) => set.has(y))) return false;
    }
    if (skip !== 'aspect_ratio' && params.aspect_ratio?.length) {
      const set = new Set(params.aspect_ratio.map((v) => v.toLowerCase()));
      if (!set.has((p.aspect_ratio || '').toLowerCase())) return false;
    }
    if (skip !== 'type' && params.type?.length) {
      const set = new Set(params.type.map((v) => v.toUpperCase()));
      if (!set.has((p.product_type || '').toUpperCase())) return false;
    }
    if (skip !== 'finish' && params.finish?.length) {
      const set = new Set(params.finish.map((v) => v.toLowerCase()));
      if (!set.has((p.finish || '').toLowerCase())) return false;
    }
    if (skip !== 'privacy' && params.privacy !== undefined) {
      if (p.is_privacy !== params.privacy) return false;
    }
    if (skip !== 'availability' && params.availability) {
      if (params.availability === 'in_stock' && !p.is_available) return false;
      if (params.availability === 'out_of_stock' && p.is_available) return false;
    }
    if (skip !== 'device_type' && params.device_type?.length) {
      const set = new Set(params.device_type.map((v) => v.toLowerCase()));
      if (!set.has(p.device_type.toLowerCase())) return false;
    }
    if (skip !== 'price') {
      if (params.min_price !== undefined && p.price < params.min_price) return false;
      if (params.max_price !== undefined && p.price > params.max_price) return false;
    }
    return true;
  };

  const finalIndices = candidateIndices.filter((idx) => matchesProduct(snap.products[idx]!));

  // Sorting
  const sortMode = params.sort || (params.q ? 'relevance' : 'default');
  if (sortMode === 'relevance' && params.q) {
    finalIndices.sort(
      (a, b) => (relevanceScores.get(b) ?? 0) - (relevanceScores.get(a) ?? 0) || a - b,
    );
  } else if (sortMode === 'price_asc') {
    finalIndices.sort((a, b) => snap.products[a]!.price - snap.products[b]!.price);
  } else if (sortMode === 'price_desc') {
    finalIndices.sort((a, b) => snap.products[b]!.price - snap.products[a]!.price);
  } else if (sortMode === 'name_asc') {
    finalIndices.sort((a, b) => snap.products[a]!.name.localeCompare(snap.products[b]!.name));
  } else if (sortMode === 'newest') {
    finalIndices.sort(
      (a, b) =>
        new Date(snap.products[b]!.created_at).getTime() -
        new Date(snap.products[a]!.created_at).getTime(),
    );
  } else {
    finalIndices.sort(
      (a, b) =>
        new Date(snap.products[b]!.created_at).getTime() -
          new Date(snap.products[a]!.created_at).getTime() || a - b,
    );
  }

  // Disjunctive facets
  const buildFacetCounts = (
    skipKey: FilterKey,
    extractor: (p: IndexedProduct) => string[],
    numericSort = false,
  ) => {
    const counts = new Map<string, number>();
    for (const idx of candidateIndices) {
      const p = snap.products[idx]!;
      if (!matchesProduct(p, skipKey)) continue;
      for (const val of extractor(p)) {
        if (!val) continue;
        counts.set(val, (counts.get(val) || 0) + 1);
      }
    }
    const arr = Array.from(counts.entries()).map(([value, count]) => ({
      value,
      label: value,
      count,
    }));
    if (numericSort) {
      arr.sort((a, b) => Number(a.value) - Number(b.value));
    } else {
      arr.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    }
    return arr;
  };

  let minPrice = Infinity;
  let maxPrice = 0;
  for (const idx of candidateIndices) {
    const p = snap.products[idx]!;
    if (!matchesProduct(p, 'price')) continue;
    if (p.price < minPrice) minPrice = p.price;
    if (p.price > maxPrice) maxPrice = p.price;
  }

  const facets = {
    brands: buildFacetCounts('brand', (p) => (p.brand ? [p.brand] : [])),
    devices: buildFacetCounts('device', (p) => (p.device_name ? [p.device_name] : [])),
    model_numbers: buildFacetCounts('model_number', (p) => p.model_numbers),
    series: buildFacetCounts('series', (p) => (p.series ? [p.series] : [])),
    sizes: buildFacetCounts(
      'size',
      (p) => (p.screen_size !== undefined ? [String(p.screen_size)] : p.size ? [p.size] : []),
      true,
    ),
    years: buildFacetCounts('year', (p) => p.model_years.map(String), true),
    aspect_ratios: buildFacetCounts('aspect_ratio', (p) =>
      p.aspect_ratio ? [p.aspect_ratio] : [],
    ),
    types: buildFacetCounts('type', (p) => (p.product_type ? [p.product_type] : [])),
    finishes: buildFacetCounts('finish', (p) => (p.finish ? [p.finish] : [])),
    device_types: buildFacetCounts('device_type', (p) => [p.device_type]),
    privacy: buildFacetCounts('privacy', (p) => [p.is_privacy ? 'true' : 'false']).map((item) => ({
      ...item,
      label: item.value === 'true' ? 'Privacy Filter' : 'Non-Privacy',
    })),
    availability: buildFacetCounts('availability', (p) => [
      p.is_available ? 'in_stock' : 'out_of_stock',
    ]).map((item) => ({
      ...item,
      label: item.value === 'in_stock' ? 'In Stock' : 'Out of Stock',
    })),
    price: {
      min: Number.isFinite(minPrice) ? minPrice : 0,
      max: maxPrice,
    },
  };

  const total_results = finalIndices.length;
  const total_pages = Math.max(1, Math.ceil(total_results / params.limit));
  const safePage = Math.min(Math.max(1, params.page), total_pages);
  const start = (safePage - 1) * params.limit;
  const results = finalIndices
    .slice(start, start + params.limit)
    .map((idx) => toCardProduct(snap.products[idx]!));

  return {
    results,
    page: safePage,
    limit: params.limit,
    total_results,
    total_pages,
    relaxed,
    did_you_mean,
    facets,
  };
}

export async function getPublicCategoryTree(hideEmpty = true): Promise<CategoryTreeNode[]> {
  const snap = await getCatalogSnapshot();
  const countByCat = new Map<string, number>();
  for (const p of snap.products) {
    for (const cid of p.category_ids) {
      countByCat.set(cid, (countByCat.get(cid) || 0) + 1);
    }
  }

  const buildNode = (cat: CatalogSnapshot['categories'][number]): CategoryTreeNode | null => {
    const children = snap.categories
      .filter((c) => c.parent_id === cat.id)
      .map(buildNode)
      .filter((n): n is CategoryTreeNode => n !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
    const product_count = countByCat.get(cat.id) || 0;
    if (hideEmpty && product_count === 0 && children.length === 0) {
      return null;
    }
    return {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      level: cat.level,
      product_count,
      children,
    };
  };

  return snap.categories
    .filter((c) => c.parent_id === null)
    .map(buildNode)
    .filter((n): n is CategoryTreeNode => n !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}
