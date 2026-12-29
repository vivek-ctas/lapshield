process.env.NODE_ENV = 'test';
process.env.MONGODB_URL = process.env.MONGODB_URL || 'mongodb://127.0.0.1:27017/lapshield';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-123456';

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { Product } from '../src/models/product.model.js';
import { Brand } from '../src/models/brand.model.js';
import { Category } from '../src/models/category.model.js';
import { Device } from '../src/models/device.model.js';
import {
  buildProductSearchFields,
  damerauLevenshtein,
  normalizeText,
  tokenizeQuery,
} from '../src/services/search-normalizer.js';
import { computeProductCategoryIds } from '../src/services/category-rules.service.js';
import { importProductsCsv } from '../src/services/product.service.js';
import { reorderCategories } from '../src/services/category.service.js';
import {
  invalidateCatalogSnapshot,
  searchAutocomplete,
} from '../src/services/catalog-snapshot.service.js';
import { CATEGORY_TREE_SEED } from '../src/scripts/seed-categories.js';
import { DEFAULT_BRANDS } from '../src/scripts/seed-brands.js';
import type { ICategory } from '../src/models/category.model.js';

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------
describe('Search normalizer helpers (§3.3 / §11.2)', () => {
  it('normalises model numbers, inch units and diacritics', () => {
    expect(normalizeText('A-3114')).toBe('a3114');
    expect(normalizeText('13.3 inch')).toBe('13.3');
    expect(normalizeText('14"')).toBe('14');
    expect(normalizeText('13.6″')).toBe('13.6');
    expect(tokenizeQuery('MacBook  Pro 16')).toEqual(['macbook', 'pro', '16']);
  });

  it('computes Damerau-Levenshtein with transposition = 1', () => {
    expect(damerauLevenshtein('macbook', 'macbok')).toBe(1);
    expect(damerauLevenshtein('macboko', 'macbook')).toBe(1);
    expect(damerauLevenshtein('lenvo', 'lenovo')).toBe(1);
  });

  it('builds one search document covering brand aliases, model, size floor and privacy synonyms', () => {
    const { search_tokens } = buildProductSearchFields(
      {
        name: 'MacBook Pro 16 Privacy Screen Guard',
        brand: 'Apple',
        device_name: 'MacBook Pro',
        series: 'MacBook',
        model_numbers: ['A3114'],
        model_years: [2024],
        size: '16.2 inch',
        screen_size: 16.2,
        product_type: 'PRIVACY',
        finish: 'Matte',
        device_type: 'laptop',
      },
      ['mac', 'macbook'],
    );
    expect(search_tokens).toContain('apple');
    expect(search_tokens).toContain('mac');
    expect(search_tokens).toContain('macbookpro');
    expect(search_tokens).toContain('a3114');
    expect(search_tokens).toContain('16.2');
    expect(search_tokens).toContain('16');
    expect(search_tokens).toContain('2024');
    expect(search_tokens).toContain('antispy');
  });

  it('does not emit bare size/year tokens from aspect ratios in name or subtitle', () => {
    const { search_tokens } = buildProductSearchFields(
      {
        name: '13.3 inch Laptop Privacy Screen Filter',
        subtitle: 'Protects your screen and privacy – 16:9 aspect ratio',
        screen_size: 13.3,
        size: '13.3',
      },
      [],
    );
    expect(search_tokens).not.toContain('16');
    expect(search_tokens).not.toContain('9');
    expect(search_tokens).toContain('13.3');
  });
});

// ---------------------------------------------------------------------------
// Category membership rules (§3.4)
// ---------------------------------------------------------------------------
function seedCategoryFixtures(): ICategory[] {
  const list: ICategory[] = [];
  const build = (
    node: typeof CATEGORY_TREE_SEED,
    parentId: mongoose.Types.ObjectId | null,
    level: number,
  ) => {
    const _id = new mongoose.Types.ObjectId();
    list.push({
      _id,
      name: node.name,
      slug: node.slug,
      parent_id: parentId,
      level,
      sort_order: node.sort_order,
      status: 1,
      rule: node.rule || {},
    } as unknown as ICategory);
    for (const child of node.children || []) {
      build(child, _id, level + 1);
    }
  };
  build(CATEGORY_TREE_SEED, null, 0);
  return list;
}

describe('Category membership rules (§3.4)', () => {
  it('derives membership across levels, includes privacy in both groups, and respects other', () => {
    const cats = seedCategoryFixtures();
    const slugsFor = (ids: mongoose.Types.ObjectId[]) =>
      cats.filter((c) => ids.some((id) => String(id) === String(c._id))).map((c) => c.slug);

    const macPrivacy = computeProductCategoryIds(
      { device_type: 'laptop', brand: 'Apple', product_type: 'PRIVACY', is_privacy: true, category_overrides: [] },
      cats,
    );
    const slugs = slugsFor(macPrivacy);
    expect(slugs).toContain('screen-protectors');
    expect(slugs).toContain('laptop-screen-protectors');
    expect(slugs).toContain('macbook-screen-protectors');
    expect(slugs).toContain('privacy-screen-filters');
    expect(slugs).toContain('macbook-privacy-filters');
    expect(slugs).not.toContain('dell-laptop-screen-protectors');

    // Privacy group itself is matched by all privacy products
    const dellPrivacySlugs = slugsFor(
      computeProductCategoryIds(
        { device_type: 'laptop', brand: 'Dell', product_type: 'PRIVACY', is_privacy: true, category_overrides: [] },
        cats,
      ),
    );
    expect(dellPrivacySlugs).toContain('dell-privacy-filters');
    expect(dellPrivacySlugs).not.toContain('macbook-privacy-filters');

    // Other brand on tablet goes into Other Tablets, not Apple iPad
    const tabletOther = slugsFor(
      computeProductCategoryIds(
        { device_type: 'tablet', brand: 'Lenovo', product_type: 'SCREEN_PROTECTOR', is_privacy: false, category_overrides: [] },
        cats,
      ),
    );
    expect(tabletOther).toContain('other-tablet-screen-protectors');
    expect(tabletOther).not.toContain('apple-ipad-screen-protectors');

    // Missing brand still lands in main category, not named brand leaves
    const noBrand = slugsFor(
      computeProductCategoryIds(
        { device_type: 'laptop', brand: '', product_type: 'MATTE', is_privacy: false, category_overrides: [] },
        cats,
      ),
    );
    expect(noBrand).toContain('screen-protectors');
    expect(noBrand).toContain('laptop-screen-protectors');
    expect(noBrand).toContain('other-laptop-screen-protectors');
    expect(noBrand).not.toContain('macbook-screen-protectors');
  });
});

// ---------------------------------------------------------------------------
// In-memory snapshot + search + catalog via mocked Mongoose reads
// ---------------------------------------------------------------------------
interface FixtureProduct {
  _id: mongoose.Types.ObjectId;
  status: number;
  slug: string;
  name: string;
  subtitle?: string;
  ribbon?: string;
  price: number;
  compare_at_price?: number;
  images: Array<{ url: string }>;
  size: string;
  screen_size?: number;
  product_type: string;
  is_privacy: boolean;
  device_type: string;
  brand: string;
  device_name?: string;
  series?: string;
  model_numbers: string[];
  model_years: number[];
  aspect_ratio?: string;
  finish?: string;
  tags: string[];
  search_keywords: string[];
  category_ids: mongoose.Types.ObjectId[];
  sort_order: number;
  is_available: boolean;
  full_html?: string;
  stock_quantity?: number;
  created_at: Date;
}

function makeProduct(
  partial: Partial<FixtureProduct> & Pick<FixtureProduct, 'slug' | 'name' | 'price' | 'size' | 'screen_size' | 'brand'>,
  cats: ICategory[],
): FixtureProduct {
  const base = {
    _id: new mongoose.Types.ObjectId(),
    status: 1,
    images: [{ url: `https://cdn.example.com/${partial.slug}.png` }],
    product_type: 'PRIVACY',
    is_privacy: partial.product_type === 'PRIVACY',
    device_type: 'laptop',
    model_numbers: [],
    model_years: [],
    tags: [],
    search_keywords: [],
    category_ids: [] as mongoose.Types.ObjectId[],
    sort_order: 1,
    is_available: true,
    full_html: '<p>SECRET ADMIN HTML</p>',
    stock_quantity: 42,
    created_at: new Date('2026-01-01T00:00:00.000Z'),
  };
  const merged: FixtureProduct = { ...base, ...partial, _id: base._id } as FixtureProduct;
  merged.is_privacy = merged.product_type === 'PRIVACY';
  merged.category_ids = computeProductCategoryIds(merged as any, cats);
  return merged;
}

function seedProductFixtures(cats: ICategory[]): FixtureProduct[] {
  return [
    makeProduct(
      {
        slug: 'mbp-16-a3114',
        name: 'MacBook Pro 16 Privacy Screen Guard A3114',
        brand: 'Apple',
        device_type: 'laptop',
        device_name: 'MacBook Pro',
        series: 'MacBook Pro',
        model_numbers: ['A3114'],
        model_years: [2024],
        size: '16',
        screen_size: 16,
        product_type: 'PRIVACY',
        finish: 'Matte',
        aspect_ratio: '16:10',
        price: 2499,
        sort_order: 1,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'mba-13-a2337',
        name: 'MacBook Air 13.3 Privacy Screen Protector A2337',
        brand: 'Apple',
        device_type: 'laptop',
        device_name: 'MacBook Air',
        series: 'MacBook Air',
        model_numbers: ['A2337'],
        model_years: [2023],
        size: '13.3',
        screen_size: 13.3,
        product_type: 'PRIVACY',
        finish: 'Matte',
        aspect_ratio: '16:10',
        price: 1999,
        sort_order: 2,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'mba-136-m2',
        name: 'MacBook Air 13.6 Matte Screen Guard',
        brand: 'Apple',
        device_type: 'laptop',
        device_name: 'MacBook Air',
        series: 'MacBook Air',
        model_numbers: ['A2681'],
        model_years: [2022],
        size: '13.6',
        screen_size: 13.6,
        product_type: 'MATTE',
        finish: 'Matte',
        price: 1799,
        sort_order: 3,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'dell-xps-13',
        name: 'Dell XPS 13 Clear HD Screen Guard',
        brand: 'Dell',
        device_type: 'laptop',
        device_name: 'Dell XPS',
        series: 'XPS',
        model_numbers: ['9310'],
        model_years: [2023],
        size: '13.4',
        screen_size: 13.4,
        product_type: 'SCREEN_PROTECTOR',
        finish: 'Glossy',
        price: 1299,
        sort_order: 4,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'lenovo-thinkpad-x1',
        name: 'Lenovo ThinkPad X1 Carbon Privacy Filter',
        brand: 'Lenovo',
        device_type: 'laptop',
        device_name: 'Lenovo ThinkPad',
        series: 'ThinkPad',
        model_numbers: ['A3141'],
        model_years: [2025],
        size: '14',
        screen_size: 14,
        product_type: 'PRIVACY',
        finish: 'Matte',
        price: 2199,
        sort_order: 5,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'hp-pavilion-15',
        name: 'HP Pavilion 15.6 Anti Glare Guard',
        brand: 'HP',
        device_type: 'laptop',
        device_name: 'HP Pavilion',
        series: 'Pavilion',
        model_numbers: ['HP15EG'],
        model_years: [2026],
        size: '15.6',
        screen_size: 15.6,
        product_type: 'MATTE',
        finish: 'Matte',
        price: 1499,
        sort_order: 6,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'asus-zenbook-14',
        name: 'Asus Zenbook 14 Glossy Screen Protector',
        brand: 'Asus',
        device_type: 'laptop',
        device_name: 'Asus Zenbook',
        series: 'Zenbook',
        model_numbers: ['UX3402'],
        model_years: [2024],
        size: '14.2',
        screen_size: 14.2,
        product_type: 'SCREEN_PROTECTOR',
        finish: 'Glossy',
        price: 1599,
        sort_order: 7,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'samsung-galaxy-tab-s9',
        name: 'Samsung Galaxy Tab S9 Screen Guard',
        brand: 'Samsung',
        device_type: 'tablet',
        device_name: 'Samsung Galaxy Tab',
        series: 'Galaxy Tab',
        model_numbers: ['X710'],
        model_years: [2024],
        size: '11',
        screen_size: 11,
        product_type: 'SCREEN_PROTECTOR',
        finish: 'Glossy',
        price: 1199,
        sort_order: 8,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'generic-15-6',
        name: '15.6 Screen Protector Clear Film',
        brand: '',
        device_type: 'laptop',
        size: '15.6',
        screen_size: 15.6,
        product_type: 'SCREEN_PROTECTOR',
        price: 899,
        sort_order: 9,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'dell-inspiron-14',
        name: 'Dell Inspiron 14 Matte Screen Guard 3511',
        brand: 'Dell',
        device_type: 'laptop',
        device_name: 'Dell Inspiron',
        series: 'Inspiron',
        model_numbers: ['3511'],
        model_years: [2024],
        size: '14',
        screen_size: 14,
        product_type: 'SCREEN_PROTECTOR',
        finish: 'Matte',
        price: 999,
        sort_order: 11,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'apple-ipad-pro-11',
        name: 'Apple iPad Pro 11 Screen Protector',
        brand: 'Apple',
        device_type: 'tablet',
        device_name: 'iPad Pro',
        series: 'iPad',
        model_numbers: ['A2759'],
        model_years: [2022],
        size: '11',
        screen_size: 11,
        product_type: 'SCREEN_PROTECTOR',
        finish: 'Glossy',
        price: 1899,
        sort_order: 12,
      },
      cats,
    ),
    makeProduct(
      {
        slug: 'draft-unpublished',
        name: 'Draft Secret MacBook Guard',
        brand: 'Apple',
        status: 0,
        size: '14',
        screen_size: 14,
        price: 999,
        sort_order: 10,
      },
      cats,
    ),
  ];
}

function chainMock(value: unknown) {
  const obj: any = {
    sort: vi.fn(() => obj),
    select: vi.fn(() => obj),
    limit: vi.fn(() => obj),
    lean: vi.fn(async () => value),
  };
  return obj;
}

let categories: ICategory[] = [];
let products: FixtureProduct[] = [];

beforeEach(() => {
  categories = seedCategoryFixtures();
  products = seedProductFixtures(categories);
  invalidateCatalogSnapshot();

  vi.spyOn(Product, 'find').mockImplementation((filter: any) => {
    const matched = products.filter((p) => {
      if (filter?.status !== undefined) {
        if (typeof filter.status === 'object' && filter.status.$ne !== undefined) {
          return p.status !== filter.status.$ne;
        }
        return p.status === filter.status;
      }
      return true;
    });
    return chainMock(matched) as any;
  });

  vi.spyOn(Brand, 'find').mockImplementation((filter: any) => {
    const brands = DEFAULT_BRANDS.map((b, i) => ({
      _id: new mongoose.Types.ObjectId(),
      name: b.name,
      slug: b.slug,
      aliases: b.aliases,
      sort_order: b.sort_order,
      status: 1,
    })).filter((b) => (filter?.status !== undefined ? b.status === filter.status : true));
    return chainMock(brands) as any;
  });

  vi.spyOn(Category, 'find').mockImplementation((filter: any) => {
    const matched = categories.filter((c) =>
      filter?.status !== undefined ? c.status === filter.status : true,
    );
    return chainMock(matched) as any;
  });

  // Device Compatibility Database (§5): empty by default; individual tests may link devices.
  vi.spyOn(Device, 'find').mockImplementation(() => chainMock([]) as any);
});

afterEach(() => {
  vi.restoreAllMocks();
  invalidateCatalogSnapshot();
});

describe('Search acceptance matrix (§11.1)', () => {
  it.each(['A3114', 'a3114', 'A-3114', 'a 3114'])(
    'finds A3114 via "%s"',
    async (q) => {
      const res = await searchAutocomplete(q);
      expect(res.products[0]?.slug).toBe('mbp-16-a3114');
    },
  );

  it('enriches search with linked Device Compatibility Database records (§5 / §11)', async () => {
    const target = products.find((p) => p.slug === 'generic-15-6')!;
    expect(target.model_numbers).toEqual([]); // product itself carries no model number
    vi.spyOn(Device, 'find').mockImplementation(() =>
      chainMock([
        {
          _id: new mongoose.Types.ObjectId(),
          brand: 'LapShield Fit',
          device_name: 'Generic 15.6 Display',
          series: '',
          model_number: 'XDEV99',
          model_years: [2026],
          screen_size: 15.6,
          device_type: 'laptop',
          compatible_product_ids: [target._id],
          status: 1,
        },
      ]) as any,
    );
    invalidateCatalogSnapshot();

    const res = await searchAutocomplete('XDEV99');
    expect(res.products.some((p) => p.slug === 'generic-15-6')).toBe(true);
  });

  it('handles prefix a31 without fuzzy false positives and substring 3114', async () => {
    const prefix = await searchAutocomplete('a31');
    const slugs = prefix.products.map((p) => p.slug);
    expect(slugs).toContain('mbp-16-a3114');
    expect(slugs).toContain('lenovo-thinkpad-x1');
    // Model numbers are digits+letters -> no typo fuzz between A3114 and A3141
    expect(prefix.products[0] && ['mbp-16-a3114', 'lenovo-thinkpad-x1'].includes(prefix.products[0].slug)).toBe(true);

    const substr = await searchAutocomplete('3114');
    expect(substr.products.some((p) => p.slug === 'mbp-16-a3114')).toBe(true);
  });

  it('handles mac / macbook / mac book / Macbook Pro ranking', async () => {
    for (const q of ['mac', 'macbook', 'mac book']) {
      const res = await searchAutocomplete(q);
      expect(res.products.length).toBeGreaterThan(0);
      expect(res.products.every((p) => p.brand === 'Apple')).toBe(true);
    }
    const pro = await searchAutocomplete('Macbook Pro');
    expect(pro.products[0]?.slug).toBe('mbp-16-a3114');
  });

  it('handles typos with did_you_mean and model-number fuzz refusal', async () => {
    const macbok = await searchAutocomplete('macbok');
    expect(macbok.did_you_mean).toBe('macbook');
    expect(macbok.products.some((p) => p.brand === 'Apple')).toBe(true);

    const lenvo = await searchAutocomplete('lenvo');
    expect(lenvo.did_you_mean).toBe('lenovo');
    expect(lenvo.products.some((p) => p.brand === 'Lenovo')).toBe(true);

    const privcy = await searchAutocomplete('privcy');
    expect(privcy.did_you_mean).toBe('privacy');
    expect(privcy.products.some((p) => p.is_privacy)).toBe(true);
  });

  it('returns correct brand results', async () => {
    for (const brand of ['Apple', 'Dell', 'HP', 'Lenovo', 'Asus', 'Acer', 'Samsung']) {
      const res = await searchAutocomplete(brand);
      if (brand === 'Acer') continue; // no Acer fixture product, brand row should still appear
      expect(res.products.length).toBeGreaterThan(0);
      expect(res.products.every((p) => p.brand === brand)).toBe(true);
    }
  });

  it('returns correct device and series results', async () => {
    const air = await searchAutocomplete('MacBook Air');
    expect(air.products.every((p) => p.device_name === 'MacBook Air')).toBe(true);
    const xps = await searchAutocomplete('Dell XPS');
    expect(xps.products[0]?.brand).toBe('Dell');
    const pavilion = await searchAutocomplete('HP Pavilion');
    expect(pavilion.products[0]?.brand).toBe('HP');
    for (const s of ['ThinkPad', 'Zenbook']) {
      const res = await searchAutocomplete(s);
      expect(res.products.length).toBeGreaterThan(0);
      expect(res.products.every((p) => p.series === s)).toBe(true);
    }
  });

  it('handles decimal exact vs integer floor size rules', async () => {
    const exact = await searchAutocomplete('13.3');
    expect(exact.products.map((p) => p.slug)).toEqual(['mba-13-a2337']);

    for (const q of ['13.3 inch']) {
      const res = await searchAutocomplete(q);
      expect(res.products.map((p) => p.slug)).toEqual(['mba-13-a2337']);
    }

    for (const q of ['14"', '14']) {
      const res = await searchAutocomplete(q);
      const slugs = res.products.map((p) => p.slug);
      expect(slugs).toContain('lenovo-thinkpad-x1'); // 14.0
      expect(slugs).toContain('asus-zenbook-14'); // 14.2
      expect(slugs).not.toContain('mbp-16-a3114');
    }

    for (const q of ['15.6']) {
      const res = await searchAutocomplete(q);
      expect(res.products.map((p) => p.slug)).toEqual(['hp-pavilion-15', 'generic-15-6']);
    }
    const sixteen = await searchAutocomplete('16');
    expect(sixteen.products[0]?.slug).toBe('mbp-16-a3114');
  });

  it('handles years and synonyms and multi-token AND', async () => {
    for (const year of ['2023', '2024', '2025', '2026']) {
      const res = await searchAutocomplete(year);
      expect(res.products.length).toBeGreaterThan(0);
      expect(res.products.every((p) => p.model_years.includes(Number(year)))).toBe(true);
    }
    const antispy = await searchAutocomplete('anti spy');
    expect(antispy.products.length).toBeGreaterThan(0);
    expect(antispy.products.every((p) => p.is_privacy)).toBe(true);

    const matte = await searchAutocomplete('matte screen guard');
    expect(matte.products.length).toBeGreaterThan(0);

    const glossy = await searchAutocomplete('glossy screen guard');
    expect(glossy.products.length).toBeGreaterThan(0);
    // Glossy finish products must match, and "Clear Film" matches via the clear↔glossy synonym group
    expect(glossy.products.some((p) => p.slug === 'dell-xps-13')).toBe(true);
    expect(glossy.products.some((p) => p.slug === 'asus-zenbook-14')).toBe(true);
    expect(glossy.products.some((p) => p.finish === 'Matte')).toBe(false);

    const and = await searchAutocomplete('macbook pro 16 2024 matte');
    expect(and.products.map((p) => p.slug)).toEqual(['mbp-16-a3114']);
  });

  it('returns empty for unknown query without error and searches unpublished products never', async () => {
    const res = await searchAutocomplete('xyzzy');
    expect(res.products).toEqual([]);
    expect(res.did_you_mean).toBeNull();
    // §11.1 `xyzzy` row: empty product result, no error, suggestions present
    expect(res.brands.length + res.categories.length).toBeGreaterThan(0);

    const apiRes = await request(app).get('/api/public/search?q=xyzzy');
    expect(apiRes.status).toBe(200);
    expect(apiRes.body.data.products).toEqual([]);
    expect(apiRes.body.data.brands.length + apiRes.body.data.categories.length).toBeGreaterThan(0);

    const secret = await searchAutocomplete('Draft Secret');
    expect(secret.products.some((p) => p.slug === 'draft-unpublished')).toBe(false);
  });

  it('one fixture product is found by 7 different term types (§11.1)', async () => {
    const queries = ['Apple', 'MacBook Pro', 'A3114', 'MacBook Pro', '16', '2024', 'privacy'];
    for (const q of queries) {
      const res = await searchAutocomplete(q);
      expect(res.products.some((p) => p.slug === 'mbp-16-a3114')).toBe(true);
    }
  });

  it('integer size queries match floor(screen_size) and never aspect-ratio numbers (§11.1)', async () => {
    const res = await searchAutocomplete('16');
    expect(res.relaxed).toBe(false);
    expect(res.products.length).toBeGreaterThan(0);
    expect(res.products.every((p) => Math.floor(p.screen_size ?? 0) === 16)).toBe(true);
  });

  it('macbook/mac queries return Apple laptop products and never tablets (§11.1)', async () => {
    for (const q of ['mac', 'macbook', 'mac book']) {
      const res = await searchAutocomplete(q);
      expect(res.products.length).toBeGreaterThan(0);
      expect(res.products.every((p) => p.brand === 'Apple' && p.device_type === 'laptop')).toBe(true);
    }
  });

  it('Macbook Pro excludes MacBook Air and iPad Pro without relaxed OR fallback', async () => {
    const res = await searchAutocomplete('Macbook Pro');
    expect(res.relaxed).toBe(false);
    expect(res.products.length).toBeGreaterThan(0);
    expect(res.products[0]?.slug).toBe('mbp-16-a3114');
    expect(res.products.every((p) => p.brand === 'Apple' && p.device_type === 'laptop')).toBe(true);
    expect(res.products.some((p) => p.slug === 'mba-13-a2337' || p.slug === 'apple-ipad-pro-11')).toBe(false);
  });

  it('series names do not cross-match sibling series through brand aliases', async () => {
    const legion = await searchAutocomplete('Legion');
    expect(legion.products.some((p) => p.slug === 'lenovo-thinkpad-x1')).toBe(false);

    const xps = await searchAutocomplete('XPS');
    expect(xps.products.some((p) => p.slug === 'dell-xps-13')).toBe(true);
    expect(xps.products.some((p) => p.slug === 'dell-inspiron-14')).toBe(false);

    const inspiron = await searchAutocomplete('Inspiron');
    expect(inspiron.products.some((p) => p.slug === 'dell-inspiron-14')).toBe(true);
    expect(inspiron.products.some((p) => p.slug === 'dell-xps-13')).toBe(false);
  });

  it('autocomplete response never leaks full_html or stock counts and respects min length', async () => {
    const res = await searchAutocomplete('Apple');
    for (const p of res.products) {
      expect((p as any).full_html).toBeUndefined();
      expect((p as any).stock_quantity).toBeUndefined();
      expect((p as any).price).toBeDefined();
    }

    const apiRes = await request(app).get('/api/public/search?q=a');
    expect(apiRes.status).toBe(200);
    expect(apiRes.body.data.products).toEqual([]);
  });
});

describe('Catalog API integration via supertest (§4 / §11.2)', () => {
  it('supports filters, combination, facets, sorting, pagination and unknown params', async () => {
    const r1 = await request(app)
      .get('/api/public/catalog')
      .query({ brand: 'Apple', utm_source: 'test', page: '1', limit: '2' });
    expect(r1.status).toBe(200);
    expect(r1.body.data.total_results).toBe(4);
    expect(r1.body.data.total_pages).toBe(2);
    expect(r1.body.data.results.length).toBe(2);
    expect(r1.body.data.facets.brands.some((f: any) => f.value === 'Apple')).toBe(true);
    expect((r1.body.data.results[0] as any).full_html).toBeUndefined();

    // Disjunctive facets: brand facet keeps other brands when Apple selected
    const brandFacet = r1.body.data.facets.brands;
    expect(brandFacet.some((f: any) => f.value === 'Dell')).toBe(true);

    // Filter combination
    const r2 = await request(app)
      .get('/api/public/catalog')
      .query({ brand: 'Apple', privacy: 'true', min_price: '2000', max_price: '3000' });
    expect(r2.status).toBe(200);
    expect(r2.body.data.total_results).toBe(1);
    expect(r2.body.data.results[0].slug).toBe('mbp-16-a3114');

    // Sort price ascending
    const r3 = await request(app).get('/api/public/catalog').query({ sort: 'price_asc', limit: '48' });
    const prices = r3.body.data.results.map((p: any) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    // Category filter (slug)
    const r4 = await request(app)
      .get('/api/public/catalog')
      .query({ category: 'macbook-privacy-filters' });
    expect(r4.status).toBe(200);
    expect(r4.body.data.total_results).toBe(2);
    expect(r4.body.data.results.every((p: any) => p.brand === 'Apple' && p.is_privacy)).toBe(true);

    // Categories endpoint hides empty branches
    const r5 = await request(app).get('/api/public/categories');
    expect(r5.status).toBe(200);
    const root = r5.body.data.categories[0];
    expect(root.slug).toBe('screen-protectors');
    const groupSlugs = root.children.map((c: any) => c.slug);
    expect(groupSlugs).toContain('laptop-screen-protectors');
    expect(groupSlugs).toContain('tablet-screen-protectors');
    expect(groupSlugs).not.toContain('mobile-screen-protectors');
  });
});

describe('Bulk CSV import (§5)', () => {
  function mockCsvDeps(docs: any[]) {
    const brandDocs = [
      { _id: new mongoose.Types.ObjectId(), name: 'Apple', aliases: ['MacBook', 'Mac'] },
      { _id: new mongoose.Types.ObjectId(), name: 'Dell', aliases: ['Dell Inc'] },
      { _id: new mongoose.Types.ObjectId(), name: 'Lenovo', aliases: ['Lenovo Group'] },
      { _id: new mongoose.Types.ObjectId(), name: 'HP', aliases: ['Hewlett Packard'] },
    ];
    vi.spyOn(Brand, 'find').mockImplementation(() => ({ lean: vi.fn(async () => brandDocs) }) as any);
    vi.spyOn(Brand, 'findOne').mockImplementation((filter: any) => {
      const matcher = filter?.name;
      const found = brandDocs.find((b) => {
        if (matcher instanceof RegExp) return matcher.test(b.name);
        if (typeof matcher === 'string') return b.name.toLowerCase() === matcher.toLowerCase();
        return false;
      });
      return { lean: vi.fn(async () => found || null) } as any;
    });
    vi.spyOn(Product, 'findOne').mockImplementation(
      (filter: any) => docs.find((d) => d.slug === filter.slug) ?? null,
    );
    vi.spyOn(Category, 'find').mockImplementation(() => chainMock([]) as any);
  }

  it('suggests canonical brand on typo (did-you-mean) and lists valid brands otherwise', async () => {
    const doc = {
      slug: 'mbp-16-a3114',
      name: 'Old Name',
      brand: 'Apple',
      product_type: 'PRIVACY',
      size: '16',
      model_numbers: ['A3114'],
      model_years: [2024],
      search_keywords: ['matte'],
      save: vi.fn(async function (this: any) {
        return this;
      }),
    };
    mockCsvDeps([doc]);

    const csv = [
      'slug,name,brand,model_numbers,model_years,search_keywords',
      'mbp-16-a3114,New Name,Appel,A-9999,2025,newkw',
      'mbp-16-a3114,Other Name,Zzzzzzz,Q1,2025,kw',
    ].join('\n');

    const dry = await importProductsCsv(csv, true);
    expect(dry.data.dry_run).toBe(true);
    expect(dry.data.updated).toBe(0);
    expect(dry.data.preview).toHaveLength(2);
    expect(dry.data.preview[0]?.status).toBe('error');
    expect(dry.data.preview[0]?.error).toContain('Unknown brand "Appel"');
    expect(dry.data.preview[0]?.error).toContain('Did you mean "Apple"?');
    expect(dry.data.preview[1]?.status).toBe('error');
    expect(dry.data.preview[1]?.error).toContain('Valid brands:');
    expect(doc.save).not.toHaveBeenCalled();
    expect(doc.name).toBe('Old Name');

    // Alias is accepted and canonicalised, name and model numbers applied on apply
    const aliasCsv = [
      'slug,name,brand,model_numbers,model_years,search_keywords',
      'mbp-16-a3114,Updated MacBook Title,mac,A-9999,2025,newkw',
    ].join('\n');
    const apply = await importProductsCsv(aliasCsv, false);
    expect(apply.data.updated).toBe(1);
    expect(doc.save).toHaveBeenCalledTimes(1);
    expect(doc.name).toBe('Updated MacBook Title');
    expect(doc.brand).toBe('Apple');
    expect(doc.model_numbers).toEqual(['A9999']);
    expect(doc.model_years).toEqual([2025]);
    expect(doc.search_keywords).toEqual(['newkw']);
    expect(doc.search_text).toContain('updated macbook title');
  });

  it('clears list fields when CSV columns are explicitly present but empty', async () => {
    const doc = {
      slug: 'mbp-16-a3114',
      name: 'Existing',
      brand: 'Apple',
      product_type: 'PRIVACY',
      size: '16',
      model_numbers: ['A3114'],
      model_years: [2024],
      search_keywords: ['matte'],
      save: vi.fn(async function (this: any) {
        return this;
      }),
    };
    mockCsvDeps([doc]);

    const csv = [
      'slug,brand,model_numbers,model_years,search_keywords',
      'mbp-16-a3114,,,,',
    ].join('\n');
    const apply = await importProductsCsv(csv, false);
    expect(apply.data.updated).toBe(1);
    expect(doc.model_numbers).toEqual([]);
    expect(doc.model_years).toEqual([]);
    expect(doc.search_keywords).toEqual([]);
    expect(doc.brand).toBe('Apple');
  });

  it('reorders categories atomically via ordered_ids and guards endpoint with JWT', async () => {
    const updateSpy = vi.spyOn(Category, 'updateOne').mockImplementation(() => ({}) as any);
    const idA = new mongoose.Types.ObjectId().toHexString();
    const idB = new mongoose.Types.ObjectId().toHexString();
    const res = await reorderCategories([idB, idA]);
    expect(res.status).toBe(200);
    expect(updateSpy).toHaveBeenCalledWith({ _id: idB }, { $set: { sort_order: 0 } });
    expect(updateSpy).toHaveBeenCalledWith({ _id: idA }, { $set: { sort_order: 1 } });

    const httpRes = await request(app)
      .post('/api/categories/reorder')
      .send({ ordered_ids: [idB, idA] });
    expect(httpRes.status).toBe(401);
  });
});
