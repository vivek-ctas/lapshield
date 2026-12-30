import httpStatus from 'http-status';
import mongoose from 'mongoose';
import { Product, type IProduct } from '../models/product.model.js';
import { Brand } from '../models/brand.model.js';
import { Category, type ICategory } from '../models/category.model.js';
import { Device } from '../models/device.model.js';
import { ApiError } from '../utils/ApiError.js';
import type { PaginateOptions } from '../models/plugins/paginate.plugin.js';
import {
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
  if (filter.status !== undefined) query.status = Number(filter.status);
  if (filter.size) query.size = filter.size;
  if (filter.brand) query.brand = filter.brand;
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

export const exportProductsCsv = async (): Promise<string> => {
  const products = await Product.find({ status: { $ne: 2 } })
    .sort({ created_at: -1 })
    .lean();
  const header = [
    'slug',
    'name',
    'device_type',
    'brand',
    'device_name',
    'series',
    'model_numbers',
    'model_years',
    'size',
    'screen_size',
    'aspect_ratio',
    'product_type',
    'finish',
    'price',
    'search_keywords',
  ].join(',');

  const lines = products.map((p: any) =>
    [
      csvEscape(p.slug),
      csvEscape(p.name),
      csvEscape(p.device_type || 'laptop'),
      csvEscape(p.brand || ''),
      csvEscape(p.device_name || ''),
      csvEscape(p.series || ''),
      csvEscape((p.model_numbers || []).join('|')),
      csvEscape((p.model_years || []).join('|')),
      csvEscape(p.size),
      csvEscape(p.screen_size ?? ''),
      csvEscape(p.aspect_ratio || ''),
      csvEscape(p.product_type || ''),
      csvEscape(p.finish || ''),
      csvEscape(p.price),
      csvEscape((p.search_keywords || []).join('|')),
    ].join(','),
  );

  return [header, ...lines].join('\n');
};

function parseCsvRows(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const cells: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i]!;
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur);
    return cells.map((c) => c.trim());
  };

  const headers = splitLine(lines[0]!);
  return lines.slice(1).map((line) => {
    const vals = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = vals[i] ?? '';
    });
    return row;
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
    status: 'update' | 'skip' | 'error';
    error?: string;
  }> = [];

  let updatedCount = 0;

  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i]!;
    const slug = (r.slug || '').trim().toLowerCase();
    if (!slug) {
      preview.push({
        row: i + 2,
        slug: '',
        name: r.name || '',
        status: 'error',
        error: 'Missing slug',
      });
      continue;
    }

    const product = await Product.findOne({ slug, status: { $ne: 2 } });
    if (!product) {
      preview.push({
        row: i + 2,
        slug,
        name: r.name || '',
        status: 'error',
        error: 'Product slug not found',
      });
      continue;
    }

    const rawBrand = (r.brand || '').trim();
    if (rawBrand) {
      const canonical = brandByKey.get(rawBrand.toLowerCase());
      if (!canonical) {
        const suggestion = suggestCanonicalBrand(rawBrand);
        preview.push({
          row: i + 2,
          slug,
          name: r.name || product.name,
          status: 'error',
          error: suggestion
            ? `Unknown brand "${rawBrand}". Did you mean "${suggestion}"?`
            : `Unknown brand "${rawBrand}". Valid brands: ${brands.map((b) => b.name).join(', ')}`,
        });
        continue;
      }
      product.brand = canonical;
    }

    if (r.name !== undefined && r.name.trim() !== '') {
      product.name = r.name.trim();
    }

    if (r.device_type && ['laptop', 'tablet', 'mobile'].includes(r.device_type.toLowerCase())) {
      product.device_type = r.device_type.toLowerCase() as 'laptop' | 'tablet' | 'mobile';
    }
    if (r.device_name !== undefined && r.device_name !== '') product.device_name = r.device_name;
    if (r.series !== undefined && r.series !== '') product.series = r.series;
    if (r.aspect_ratio !== undefined && r.aspect_ratio !== '')
      product.aspect_ratio = r.aspect_ratio;
    if (r.finish !== undefined && r.finish !== '') product.finish = r.finish;
    if (r.product_type !== undefined && r.product_type !== '')
      product.product_type = r.product_type;
    if (r.size !== undefined && r.size !== '') product.size = r.size;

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

    if (!dryRun) {
      if (r.search_keywords !== undefined) product.search_keywords = keywords;
      await prepareComputedFields(product, {
        model_numbers: r.model_numbers !== undefined ? modelNums : product.model_numbers,
        model_years: r.model_years !== undefined ? modelYears : product.model_years,
        screen_size: r.screen_size ? Number(r.screen_size) : undefined,
      });
      await product.save();
      updatedCount += 1;
    }

    preview.push({ row: i + 2, slug, name: product.name, status: 'update' });
  }

  if (!dryRun) invalidateCatalogSnapshot();

  return {
    status: httpStatus.OK,
    message: dryRun
      ? `Dry run complete: ${preview.filter((p) => p.status === 'update').length} ready, ${preview.filter((p) => p.status === 'error').length} error(s).`
      : `Imported ${updatedCount} product(s).`,
    data: { dry_run: dryRun, updated: updatedCount, preview },
  };
};
