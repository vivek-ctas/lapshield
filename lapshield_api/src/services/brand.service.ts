import httpStatus from 'http-status';
import { Brand } from '../models/brand.model.js';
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

export async function listBrands() {
  const brands = await Brand.find({}).sort({ sort_order: 1, name: 1 }).lean();
  return {
    status: httpStatus.OK,
    message: 'Brands fetched successfully.',
    data: {
      brands: brands.map((b: any) => ({ ...b, id: String(b._id) })),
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
    sort_order: Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0,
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

  if (body.name !== undefined) brand.name = String(body.name).trim();
  if (body.aliases !== undefined && Array.isArray(body.aliases)) {
    brand.aliases = body.aliases.map((a: string) => String(a).trim().toLowerCase()).filter(Boolean);
  }
  if (body.sort_order !== undefined) brand.sort_order = Number(body.sort_order);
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

  const count = await Product.countDocuments({ status: { $ne: 2 }, brand: brand.name });
  if (count > 0) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Cannot delete brand with ${count} linked product(s). Deactivate it instead.`,
    );
  }

  await brand.deleteOne();
  invalidateCatalogSnapshot();
  return {
    status: httpStatus.OK,
    message: 'Brand deleted.',
  };
}
