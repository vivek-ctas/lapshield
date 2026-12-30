import httpStatus from 'http-status';
import { Brand } from '../models/brand.model.js';
import { Category } from '../models/category.model.js';
import { Device } from '../models/device.model.js';
import { Product } from '../models/product.model.js';
import { ApiError } from '../utils/ApiError.js';
import { recomputeAllProductCategoriesAndSearch } from './category-rules.service.js';
import { invalidateCatalogSnapshot } from './catalog-snapshot.service.js';

function slugify(text: string): string {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

type BrandListOptions = {
  q?: string;
  status?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
};

function parseSort(sortBy?: string, fallback: Record<string, 1 | -1> = { name: 1 }) {
  if (!sortBy) return fallback;
  const [field, dir] = String(sortBy).split(':');
  const allowed = new Set(['name', 'slug', 'status', 'created_at']);
  if (!field || !allowed.has(field)) return fallback;
  return { [field]: dir === 'desc' ? -1 : 1 } as Record<string, 1 | -1>;
}

export async function listBrands(options: BrandListOptions = {}) {
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 100));
  const filter: Record<string, any> = {};
  if (options.q && options.q.trim()) {
    const rx = new RegExp(options.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { slug: rx }, { aliases: rx }];
  }
  if (options.status === '0' || options.status === '1') filter.status = Number(options.status);

  const sort = parseSort(options.sortBy);
  const [total_results, brands] = await Promise.all([
    Brand.countDocuments(filter),
    Brand.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  const total_pages = Math.max(1, Math.ceil(total_results / limit));
  const results = brands.map((b: any) => {
    const { sort_order: _legacy, ...rest } = b;
    return { ...rest, id: String(b._id) };
  });
  return {
    status: httpStatus.OK,
    message: 'Brands fetched successfully.',
    data: {
      results,
      brands: results, // backward compat
      page,
      limit,
      total_pages,
      total_results,
    },
  };
}

export async function createBrand(body: Record<string, any>) {
  const name = String(body.name || '').trim();
  const slug = slugify(body.slug || name);
  const existing = await Brand.findOne({ $or: [{ slug }, { name }] }).lean();
  if (existing) throw new ApiError(httpStatus.CONFLICT, 'Brand already exists');

  const aliases = Array.isArray(body.aliases)
    ? body.aliases.map((a: string) => String(a).trim().toLowerCase()).filter(Boolean)
    : [];

  const brand = await Brand.create({
    name,
    slug,
    aliases,
    status: body.status === 0 ? 0 : 1,
  });

  invalidateCatalogSnapshot();
  return {
    status: httpStatus.CREATED,
    message: 'Brand created successfully.',
    data: { brand },
  };
}

export async function updateBrand(brandId: string, body: Record<string, any>) {
  const brand = await Brand.findById(brandId);
  if (!brand) throw new ApiError(httpStatus.NOT_FOUND, 'Brand not found');

  if (body.name !== undefined) {
    const nextName = String(body.name).trim();
    if (nextName !== brand.name) {
      const existing = await Brand.findOne({ name: nextName, _id: { $ne: brand._id } }).lean();
      if (existing) throw new ApiError(httpStatus.CONFLICT, 'Brand already exists');
    }
    brand.name = nextName;
  }
  if (body.aliases !== undefined && Array.isArray(body.aliases)) {
    brand.aliases = body.aliases.map((a: string) => String(a).trim().toLowerCase()).filter(Boolean);
  }
  if (body.status !== undefined) brand.status = body.status === 0 ? 0 : 1;

  await brand.save();
  await recomputeAllProductCategoriesAndSearch();
  invalidateCatalogSnapshot();

  return {
    status: httpStatus.OK,
    message: 'Brand updated successfully.',
    data: { brand },
  };
}

export async function deleteBrand(brandId: string) {
  const brand = await Brand.findById(brandId);
  if (!brand) throw new ApiError(httpStatus.NOT_FOUND, 'Brand not found');

  const [productCount, deviceCount, categoryCount] = await Promise.all([
    Product.countDocuments({ status: { $ne: 2 }, brand: brand.name }),
    Device.countDocuments({ brand: brand.name }),
    Category.countDocuments({ 'rule.brand': brand.name }),
  ]);

  const linkedParts: string[] = [];
  if (productCount > 0) linkedParts.push(`${productCount} product(s)`);
  if (deviceCount > 0) linkedParts.push(`${deviceCount} device(s)`);
  if (categoryCount > 0) linkedParts.push(`${categoryCount} category rule(s)`);

  if (linkedParts.length > 0) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Cannot delete brand linked to ${linkedParts.join(', ')}. Deactivate it instead.`,
    );
  }

  await brand.deleteOne();
  invalidateCatalogSnapshot();
  return {
    status: httpStatus.OK,
    message: 'Brand deleted.',
  };
}
