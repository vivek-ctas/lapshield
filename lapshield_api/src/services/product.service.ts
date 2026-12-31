import httpStatus from 'http-status';
import mongoose from 'mongoose';
import { Product, type IProduct } from '../models/product.model.js';
import { Brand } from '../models/brand.model.js';
import { Category, type ICategory } from '../models/category.model.js';
import { Device } from '../models/device.model.js';
import { ApiError } from '../utils/ApiError.js';
import type { PaginateOptions } from '../models/plugins/paginate.plugin.js';
import {
  ASPECT_RATIOS,
  FINISH_TYPES,
  deriveIsPrivacy,
  normalizeModelNumber,
  parseScreenSize,
} from '../config/catalog-constants.js';
import { computeProductCategoryIds } from './category-rules.service.js';
import { buildProductSearchFields, damerauLevenshtein } from './search-normalizer.js';
import { invalidateCatalogSnapshot } from './catalog-snapshot.service.js';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function prepareComputedFields(product: IProduct, body: Record<string, any>) {
  if (Array.isArray(body.model_numbers)) {
    const uniq = new Set<string>();
    for (const m of body.model_numbers) {
      const norm = normalizeModelNumber(m);
      if (norm) uniq.add(norm);
    }
    product.model_numbers = Array.from(uniq);
  }
  if (Array.isArray(body.model_years)) {
    const uniqY = new Set<number>();
    for (const y of body.model_years) {
      const n = Number(y);
      if (Number.isInteger(n) && n >= 1990 && n <= 2100) uniqY.add(n);
    }
    product.model_years = Array.from(uniqY).sort((a, b) => a - b);
  }
  if (Array.isArray(body.category_overrides)) {
    product.category_overrides = body.category_overrides
      .filter((id: string) => mongoose.Types.ObjectId.isValid(id))
      .map((id: string) => new mongoose.Types.ObjectId(id));
  }

  // Brand canonicalisation
  let brandAliases: string[] = [];
  if (product.brand) {
    const brandDoc = await Brand.findOne({
      name: new RegExp(`^${product.brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    }).lean();
    if (brandDoc) {
      product.brand = brandDoc.name;
      product.brand_id = brandDoc._id as mongoose.Types.ObjectId;
      brandAliases = brandDoc.aliases || [];
    }
  } else {
    product.brand_id = null;
  }

  product.is_privacy = deriveIsPrivacy(product.product_type);
  if (body.screen_size !== undefined && body.screen_size !== null) {
    product.screen_size = Number(body.screen_size);
  } else {
    const parsed = parseScreenSize(product.size);
    if (parsed !== undefined) product.screen_size = parsed;
  }

  const activeCategories = await Category.find({ status: 1 }).lean();
  product.category_ids = computeProductCategoryIds(product, activeCategories as ICategory[]);

  // If compatible_device_ids provided, enrich model_numbers/years/device metadata from linked devices
  if (Array.isArray(body.compatible_device_ids)) {
    const validIds = body.compatible_device_ids
      .filter((id: unknown) => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id))
      .map((id: string) => new mongoose.Types.ObjectId(id));
    if (validIds.length > 0) {
      const linkedDevices = await Device.find({ _id: { $in: validIds } }).lean();
      const modelNumSet = new Set<string>(product.model_numbers || []);
      const yearSet = new Set<number>(product.model_years || []);
      for (const d of linkedDevices) {
        if (d.model_number) modelNumSet.add(normalizeModelNumber(d.model_number));
        for (const y of d.model_years || []) yearSet.add(y);
      }
      product.model_numbers = Array.from(modelNumSet);
      product.model_years = Array.from(yearSet).sort((a, b) => a - b);
      const first = linkedDevices[0];
      if (first) {
        if (!product.device_name) product.device_name = first.device_name;
        if (!product.series && first.series) product.series = first.series;
        if (!product.aspect_ratio && first.aspect_ratio) product.aspect_ratio = first.aspect_ratio;
      }
    }
  }

  const { search_text, search_tokens } = buildProductSearchFields(product, brandAliases);
  product.search_text = search_text;
  product.search_tokens = search_tokens;
}

async function syncCompatibleDevices(
  productId: mongoose.Types.ObjectId,
  compatibleDeviceIds: unknown,
) {
  if (!Array.isArray(compatibleDeviceIds)) return;
  const validIds = compatibleDeviceIds
    .filter(
      (id: unknown): id is string => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id),
    )
    .map((id) => new mongoose.Types.ObjectId(id));

  await Promise.all([
    validIds.length > 0
      ? Device.updateMany(
          { _id: { $in: validIds } },
          { $addToSet: { compatible_product_ids: productId } },
        )
      : Promise.resolve(),
    Device.updateMany(
      { _id: { $nin: validIds }, compatible_product_ids: productId },
      { $pull: { compatible_product_ids: productId } },
    ),
  ]);
}

export const queryProducts = async (filter: Record<string, any>, options: PaginateOptions) => {
  const query: Record<string, any> = { status: { $ne: 2 } };
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (filter.status !== undefined) query.status = Number(filter.status);
  if (filter.size) query.size = filter.size;
  if (filter.brand) query.brand = new RegExp(`^${esc(String(filter.brand).trim())}$`, 'i');
  if (filter.category_id && mongoose.Types.ObjectId.isValid(String(filter.category_id))) {
    query.category_ids = new mongoose.Types.ObjectId(String(filter.category_id));
  }
  if (filter.device_type) query.device_type = String(filter.device_type).trim().toLowerCase();
  if (filter.product_type) {
    query.product_type = new RegExp(`^${esc(String(filter.product_type).trim())}$`, 'i');
  }
  if (filter.is_available === 'true' || filter.is_available === true) {
    query.is_available = true;
  } else if (filter.is_available === 'false' || filter.is_available === false) {
    query.is_available = false;
  }
  const needsDetailsOr: Record<string, any>[] = [
    { brand: { $in: ['', null] } },
    { brand: { $exists: false } },
    { device_type: { $in: ['', null] } },
    { device_type: { $exists: false } },
    { device_name: { $in: ['', null] } },
    { device_name: { $exists: false } },
  ];
  if (filter.needs_details === 'true' || filter.needs_details === true) {
    query.$or = needsDetailsOr;
  }
  if (filter.search) {
    const escaped = String(filter.search)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const searchCond = [
      { name: regex },
      { slug: regex },
      { subtitle: regex },
      { brand: regex },
      { device_name: regex },
      { model_numbers: regex },
    ];
    if (query.$or) {
      query.$and = [{ $or: query.$or }, { $or: searchCond }];
      delete query.$or;
    } else {
      query.$or = searchCond;
    }
  }

  const sortBy =
    String(options.sortBy || 'created_at:desc')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith('sort_order:'))
      .join(',') || 'created_at:desc';
  const [result, needsDetailsCount] = await Promise.all([
    Product.paginate(query, {
      ...options,
      sortBy,
      limit: options.limit || 50,
    }),
    Product.countDocuments({
      status: { $ne: 2 },
      $or: needsDetailsOr,
    }),
  ]);

  return {
    status: httpStatus.OK,
    message: 'Products fetched successfully.',
    data: { ...result, needsDetailsCount },
  };
};

export const getProductById = async (productId: string) => {
  const product = await Product.findOne({ _id: productId, status: { $ne: 2 } });
  if (!product) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Product not found');
  }
  return product;
};

export const createProduct = async (body: Record<string, any>) => {
  const baseSlug = body.slug || slugify(body.name);
  let slug = baseSlug;
  let counter = 1;
  while (await Product.exists({ slug })) {
    slug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  const { sort_order: _ignored, compatible_device_ids: _ignoredDevices, ...cleanBody } = body;
  const product = new Product({ ...cleanBody, slug });
  await prepareComputedFields(product, body);
  await product.save();
  await syncCompatibleDevices(product._id as mongoose.Types.ObjectId, body.compatible_device_ids);
  invalidateCatalogSnapshot();

  return {
    status: httpStatus.CREATED,
    message: 'Product created successfully.',
    data: { product },
  };
};

export const updateProductById = async (productId: string, body: Record<string, any>) => {
  const product = await getProductById(productId);
  if (body.slug && body.slug !== product.slug) {
    const exists = await Product.exists({ slug: body.slug, _id: { $ne: productId } });
    if (exists) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Slug is already in use');
    }
  }
  const { sort_order: _ignored, compatible_device_ids: _ignoredDevices, ...cleanBody } = body;
  Object.assign(product, cleanBody);
  await prepareComputedFields(product, body);
  await product.save();
  await syncCompatibleDevices(product._id as mongoose.Types.ObjectId, body.compatible_device_ids);
  invalidateCatalogSnapshot();

  return {
    status: httpStatus.OK,
    message: 'Product updated successfully.',
    data: { product },
  };
};

export const updateProductStatus = async (productId: string, status: number) => {
  const product = await getProductById(productId);
  product.status = status;
  await product.save();
  invalidateCatalogSnapshot();
  return {
    status: httpStatus.OK,
    message: status === 1 ? 'Product published.' : 'Product moved to draft.',
    data: { product },
  };
};

export const deleteProductById = async (productId: string) => {
  const product = await getProductById(productId);
  product.status = 2;
  await product.save();
  invalidateCatalogSnapshot();
  return {
    status: httpStatus.OK,
    message: 'Product deleted successfully.',
    data: { product },
  };
};

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function slugifyCsv(text: string): string {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const exportProductsCsv = async (): Promise<string> => {
  const products = await Product.find({ status: { $ne: 2 } })
    .sort({ created_at: -1 })
    .lean();
  const header = [
    'slug',
    'name',
    'subtitle',
    'ribbon',
    'price',
    'compare_at_price',
    'size',
    'screen_size',
    'device_type',
    'brand',
    'device_name',
    'series',
    'model_numbers',
    'model_years',
    'aspect_ratio',
    'product_type',
    'finish',
    'is_available',
    'track_stock',
    'stock_quantity',
    'status',
    'category_overrides',
    'description',
    'features',
    'specs',
    'search_keywords',
    'meta_title',
    'meta_description',
    'images',
  ].join(',');

  const lines = products.map((p: any) =>
    [
      csvEscape(p.slug),
      csvEscape(p.name),
      csvEscape(p.subtitle || ''),
      csvEscape(p.ribbon || ''),
      csvEscape(p.price),
      csvEscape(p.compare_at_price ?? ''),
      csvEscape(p.size),
      csvEscape(p.screen_size ?? ''),
      csvEscape(p.device_type || 'laptop'),
      csvEscape(p.brand || ''),
      csvEscape(p.device_name || ''),
      csvEscape(p.series || ''),
      csvEscape((p.model_numbers || []).join('|')),
      csvEscape((p.model_years || []).join('|')),
      csvEscape(p.aspect_ratio || ''),
      csvEscape(p.product_type || ''),
      csvEscape(p.finish || ''),
      csvEscape(p.is_available !== false ? 'true' : 'false'),
      csvEscape(p.track_stock ? 'true' : 'false'),
      csvEscape(p.stock_quantity ?? ''),
      csvEscape(p.status ?? 1),
      csvEscape((p.category_overrides || []).map((id: any) => String(id)).join('|')),
      csvEscape(p.full_html || p.description || ''),
      csvEscape((p.features || []).join('|')),
      csvEscape(
        (p.specs || [])
          .filter((s: any) => s?.label && s?.value)
          .map((s: any) => `${s.label}:${s.value}`)
          .join('|'),
      ),
      csvEscape((p.search_keywords || []).join('|')),
      csvEscape(p.meta_title || ''),
      csvEscape(p.meta_description || ''),
      csvEscape(
        (p.images || [])
          .map((img: any) => img?.url)
          .filter(Boolean)
          .join('|'),
      ),
    ].join(','),
  );

  return [header, ...lines].join('\n');
};

function parseCsvRows(csvText: string): Array<Record<string, string>> {
  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(cur.trim());
      cur = '';
    } else if (ch === '\n' && !inQuotes) {
      row.push(cur.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      cur = '';
    } else {
      cur += ch;
    }
  }
  row.push(cur.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);

  if (rows.length < 2) return [];
  const headers = rows[0]!;
  return rows.slice(1).map((vals) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      if (h) obj[h] = vals[i] ?? '';
    });
    return obj;
  });
}

export const importProductsCsv = async (csvText: string, dryRun = true) => {
  const rows = parseCsvRows(csvText);
  const brands = await Brand.find({ status: 1 }).lean();
  const brandByKey = new Map<string, string>();
  const brandVocab = new Map<string, string>();
  for (const b of brands) {
    brandByKey.set(b.name.toLowerCase(), b.name);
    brandVocab.set(b.name.toLowerCase(), b.name);
    for (const a of b.aliases || []) {
      brandByKey.set(a.toLowerCase(), b.name);
      brandVocab.set(a.toLowerCase(), b.name);
    }
  }

  const suggestCanonicalBrand = (raw: string): string | null => {
    const key = raw.toLowerCase();
    let best: string | null = null;
    let bestDist = Infinity;
    const maxAllowed = key.length <= 4 ? 1 : 2;
    for (const [term, canonical] of brandVocab) {
      if (Math.abs(term.length - key.length) > maxAllowed) continue;
      const dist = damerauLevenshtein(key, term);
      if (dist < bestDist || (dist === bestDist && canonical < (best || ''))) {
        bestDist = dist;
        best = canonical;
      }
    }
    return bestDist <= maxAllowed ? best : null;
  };

  const preview: Array<{
    row: number;
    slug: string;
    name: string;
    status: 'create' | 'update' | 'skip' | 'error';
    error?: string;
  }> = [];

  let updatedCount = 0;
  let createdCount = 0;

  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i]!;
    const rawName = (r.name || '').trim();
    const slug = slugifyCsv(r.slug || rawName);
    if (!slug) {
      preview.push({
        row: i + 2,
        slug: '',
        name: rawName,
        status: 'error',
        error: 'Missing slug or name',
      });
      continue;
    }

    const existing = await Product.findOne({ slug, status: { $ne: 2 } });
    const isCreate = !existing;

    if (isCreate) {
      if (rawName.length < 2) {
        preview.push({
          row: i + 2,
          slug,
          name: rawName,
          status: 'error',
          error: 'New product requires name (min 2 chars)',
        });
        continue;
      }
      const createPrice = Number((r.price || '').trim());
      if (
        !(r.price || '').trim() ||
        !Number.isFinite(createPrice) ||
        createPrice < 0 ||
        createPrice > 1000000
      ) {
        preview.push({
          row: i + 2,
          slug,
          name: rawName,
          status: 'error',
          error: 'New product requires valid price (0 - 1000000)',
        });
        continue;
      }
      if (!(r.size || '').trim()) {
        preview.push({
          row: i + 2,
          slug,
          name: rawName,
          status: 'error',
          error: 'New product requires size',
        });
        continue;
      }
    }

    // Validate price if present
    const rawPrice = r.price !== undefined ? r.price.trim() : '';
    if (rawPrice !== '') {
      const n = Number(rawPrice);
      if (!Number.isFinite(n) || n < 0 || n > 1000000) {
        preview.push({
          row: i + 2,
          slug,
          name: rawName || existing?.name || '',
          status: 'error',
          error: `Invalid price "${rawPrice}"`,
        });
        continue;
      }
    }

    // Validate compare_at_price if present
    const rawCompare = r.compare_at_price !== undefined ? r.compare_at_price.trim() : '';
    if (rawCompare !== '') {
      const n = Number(rawCompare);
      if (!Number.isFinite(n) || n < 0 || n > 1000000) {
        preview.push({
          row: i + 2,
          slug,
          name: rawName || existing?.name || '',
          status: 'error',
          error: `Invalid compare_at_price "${rawCompare}"`,
        });
        continue;
      }
    }

    // Validate device_type if present
    const rawDeviceType = (r.device_type || '').trim().toLowerCase();
    if (rawDeviceType && !['laptop', 'tablet', 'mobile'].includes(rawDeviceType)) {
      preview.push({
        row: i + 2,
        slug,
        name: rawName || existing?.name || '',
        status: 'error',
        error: `Invalid device_type "${r.device_type}". Use laptop, tablet, or mobile`,
      });
      continue;
    }

    // Validate screen_size if present
    const rawScreenSize = r.screen_size !== undefined ? r.screen_size.trim() : '';
    if (rawScreenSize !== '') {
      const n = Number(rawScreenSize);
      if (!Number.isFinite(n) || n < 1 || n > 40) {
        preview.push({
          row: i + 2,
          slug,
          name: rawName || existing?.name || '',
          status: 'error',
          error: `Invalid screen_size "${rawScreenSize}" (use 1-40)`,
        });
        continue;
      }
    }

    // Validate aspect_ratio if present
    const rawAspect = r.aspect_ratio !== undefined ? r.aspect_ratio.trim() : '';
    if (rawAspect !== '' && !ASPECT_RATIOS.includes(rawAspect as (typeof ASPECT_RATIOS)[number])) {
      preview.push({
        row: i + 2,
        slug,
        name: rawName || existing?.name || '',
        status: 'error',
        error: `Invalid aspect_ratio "${rawAspect}"`,
      });
      continue;
    }

    // Validate finish if present
    const rawFinish = r.finish !== undefined ? r.finish.trim() : '';
    if (rawFinish !== '' && !FINISH_TYPES.includes(rawFinish as (typeof FINISH_TYPES)[number])) {
      preview.push({
        row: i + 2,
        slug,
        name: rawName || existing?.name || '',
        status: 'error',
        error: `Invalid finish "${rawFinish}"`,
      });
      continue;
    }

    // Validate status if present
    const rawStatus = r.status !== undefined ? r.status.trim().toLowerCase() : '';
    if (rawStatus !== '' && !['0', '1', 'draft', 'published'].includes(rawStatus)) {
      preview.push({
        row: i + 2,
        slug,
        name: rawName || existing?.name || '',
        status: 'error',
        error: `Invalid status "${r.status}" (use 0/1/draft/published)`,
      });
      continue;
    }

    // Validate track_stock if present
    const rawTrackStock = r.track_stock !== undefined ? r.track_stock.trim().toLowerCase() : '';
    if (rawTrackStock !== '' && !['true', 'false', '1', '0', 'yes', 'no'].includes(rawTrackStock)) {
      preview.push({
        row: i + 2,
        slug,
        name: rawName || existing?.name || '',
        status: 'error',
        error: `Invalid track_stock "${r.track_stock}" (use true/false)`,
      });
      continue;
    }

    // Validate stock_quantity if present
    const rawStockQty = r.stock_quantity !== undefined ? r.stock_quantity.trim() : '';
    if (rawStockQty !== '') {
      const n = Number(rawStockQty);
      if (!Number.isInteger(n) || n < 0) {
        preview.push({
          row: i + 2,
          slug,
          name: rawName || existing?.name || '',
          status: 'error',
          error: `Invalid stock_quantity "${rawStockQty}"`,
        });
        continue;
      }
    }

    // Validate category_overrides if present
    const rawOverrides = r.category_overrides !== undefined ? r.category_overrides.trim() : '';
    if (rawOverrides !== '') {
      const ids = rawOverrides
        .split(/[|;,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const bad = ids.find((id) => !mongoose.Types.ObjectId.isValid(id));
      if (bad) {
        preview.push({
          row: i + 2,
          slug,
          name: rawName || existing?.name || '',
          status: 'error',
          error: `Invalid category_overrides id "${bad}"`,
        });
        continue;
      }
    }

    // Validate brand against active Brands & aliases
    let canonicalBrand: string | undefined;
    const rawBrand = (r.brand || '').trim();
    if (rawBrand) {
      const canonical = brandByKey.get(rawBrand.toLowerCase());
      if (!canonical) {
        const suggestion = suggestCanonicalBrand(rawBrand);
        preview.push({
          row: i + 2,
          slug,
          name: rawName || existing?.name || '',
          status: 'error',
          error: suggestion
            ? `Unknown brand "${rawBrand}". Did you mean "${suggestion}"?`
            : `Unknown brand "${rawBrand}". Valid brands: ${brands.map((b) => b.name).join(', ')}`,
        });
        continue;
      }
      canonicalBrand = canonical;
    }

    const product =
      existing ||
      new Product({
        slug,
        name: rawName,
        price: Number(rawPrice),
        size: (r.size || '').trim() || '14.2',
        product_type: (r.product_type || '').trim() || 'PRIVACY',
        device_type: (rawDeviceType as 'laptop' | 'tablet' | 'mobile') || 'laptop',
        is_available: true,
        status: 1,
      });

    if (canonicalBrand) product.brand = canonicalBrand;
    if (rawName) product.name = rawName;
    if (r.subtitle !== undefined && r.subtitle.trim() !== '') product.subtitle = r.subtitle.trim();
    if (r.ribbon !== undefined && r.ribbon.trim() !== '') product.ribbon = r.ribbon.trim();
    if (rawPrice !== '') product.price = Number(rawPrice);
    if (r.compare_at_price !== undefined) {
      product.compare_at_price = rawCompare !== '' ? Number(rawCompare) : undefined;
    }
    if (rawDeviceType) {
      product.device_type = rawDeviceType as 'laptop' | 'tablet' | 'mobile';
    }
    if (r.device_name !== undefined && r.device_name !== '') product.device_name = r.device_name;
    if (r.series !== undefined && r.series !== '') product.series = r.series;
    if (r.aspect_ratio !== undefined && r.aspect_ratio !== '')
      product.aspect_ratio = r.aspect_ratio;
    if (r.finish !== undefined && r.finish !== '') product.finish = r.finish;
    if (r.product_type !== undefined && r.product_type !== '')
      product.product_type = r.product_type;
    if (r.size !== undefined && r.size.trim() !== '') product.size = r.size.trim();
    if (r.is_available !== undefined && r.is_available.trim() !== '') {
      const av = r.is_available.trim().toLowerCase();
      product.is_available = !['false', '0', 'no', 'out_of_stock'].includes(av);
    }
    if (r.track_stock !== undefined && r.track_stock.trim() !== '') {
      const ts = r.track_stock.trim().toLowerCase();
      product.track_stock = ['true', '1', 'yes'].includes(ts);
    }
    if (r.stock_quantity !== undefined) {
      const sq = r.stock_quantity.trim();
      if (sq === '') {
        product.stock_quantity = undefined;
      } else {
        product.stock_quantity = Number(sq);
      }
    }
    if (r.status !== undefined && r.status.trim() !== '') {
      const st = r.status.trim().toLowerCase();
      product.status = st === '0' || st === 'draft' ? 0 : 1;
    }
    if (r.category_overrides !== undefined) {
      const raw = r.category_overrides.trim();
      product.category_overrides = raw
        ? raw
            .split(/[|;,]/)
            .map((s) => s.trim())
            .filter(Boolean)
            .filter((id) => mongoose.Types.ObjectId.isValid(id))
            .map((id) => new mongoose.Types.ObjectId(id))
        : [];
    }
    if (r.description !== undefined && r.description.trim() !== '') {
      product.full_html = r.description.trim().replace(/\n{3,}/g, '\n\n');
    }
    if (r.meta_title !== undefined && r.meta_title.trim() !== '') {
      product.meta_title = r.meta_title.trim();
    }
    if (r.meta_description !== undefined && r.meta_description.trim() !== '') {
      product.meta_description = r.meta_description.trim();
    }

    const modelNums = (r.model_numbers || '')
      .split(/[|;,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const modelYears = (r.model_years || '')
      .split(/[|;,]/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n));
    const keywords = (r.search_keywords || '')
      .split(/[|;,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const featuresList = (r.features || '')
      .split(/[|]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const specsList = (r.specs || '')
      .split(/[|]/)
      .map((pair) => {
        const idx = pair.indexOf(':');
        if (idx <= 0) return null;
        const label = pair.slice(0, idx).trim();
        const value = pair.slice(idx + 1).trim();
        return label && value ? { label, value } : null;
      })
      .filter((s): s is { label: string; value: string } => Boolean(s));
    const imageUrls = (r.images || '')
      .split(/[|]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (!dryRun) {
      if (r.search_keywords !== undefined) product.search_keywords = keywords;
      if (r.features !== undefined && featuresList.length > 0) product.features = featuresList;
      if (r.specs !== undefined && specsList.length > 0) product.specs = specsList;
      if (r.images !== undefined && imageUrls.length > 0) {
        product.images = imageUrls.map((url) => ({ url, alt: product.name }));
      }
      await prepareComputedFields(product, {
        model_numbers: r.model_numbers !== undefined ? modelNums : product.model_numbers,
        model_years: r.model_years !== undefined ? modelYears : product.model_years,
        screen_size: r.screen_size ? Number(r.screen_size) : undefined,
      });
      await product.save();
      if (isCreate) createdCount += 1;
      else updatedCount += 1;
    }

    preview.push({
      row: i + 2,
      slug,
      name: product.name,
      status: isCreate ? 'create' : 'update',
    });
  }

  if (!dryRun) invalidateCatalogSnapshot();

  const readyCreate = preview.filter((p) => p.status === 'create').length;
  const readyUpdate = preview.filter((p) => p.status === 'update').length;
  const errorCount = preview.filter((p) => p.status === 'error').length;

  return {
    status: httpStatus.OK,
    message: dryRun
      ? `Dry run complete: ${readyCreate} create, ${readyUpdate} update, ${errorCount} error(s).`
      : `Imported ${createdCount + updatedCount} product(s) (${createdCount} created, ${updatedCount} updated).`,
    data: {
      dry_run: dryRun,
      created: createdCount,
      updated: createdCount + updatedCount,
      preview,
    },
  };
};
