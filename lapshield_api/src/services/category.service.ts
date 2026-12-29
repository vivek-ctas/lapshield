import httpStatus from 'http-status';
import mongoose from 'mongoose';
import { Category } from '../models/category.model.js';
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

async function computeLevel(parentId: string | null | undefined): Promise<number> {
  if (!parentId) return 0;
  const parent = await Category.findById(parentId).lean();
  if (!parent) throw new ApiError(httpStatus.BAD_REQUEST, 'Parent category not found');
  const nextLevel = (parent.level ?? 0) + 1;
  if (nextLevel > 2) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Maximum category depth is 3 levels');
  }
  return nextLevel;
}

type CategoryListOptions = { q?: string; status?: string; sortBy?: string; page?: number; limit?: number };

function parseSort(sortBy?: string): Record<string, 1 | -1> {
  const fallback: Record<string, 1 | -1> = { level: 1, sort_order: 1, name: 1 };
  if (!sortBy) return fallback;
  const [field, dir] = String(sortBy).split(':');
  const allowed = new Set(['name', 'slug', 'level', 'sort_order', 'status', 'created_at']);
  if (!field || !allowed.has(field)) return fallback;
  const sort: Record<string, 1 | -1> = { [field]: dir === 'desc' ? -1 : 1 };
  // keep deterministic tiebreakers
  if (field !== 'name') sort.name = 1;
  return sort;
}

export async function listCategories(options: CategoryListOptions = {}) {
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
  const filter: Record<string, any> = {};
  if (options.q && options.q.trim()) {
    const rx = new RegExp(options.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { slug: rx }, { description: rx }];
  }
  if (options.status === '0' || options.status === '1') filter.status = Number(options.status);

  const sort = parseSort(options.sortBy);
  const [total_results, categories, counts] = await Promise.all([
    Category.countDocuments(filter),
    Category.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    Product.aggregate([
      { $match: { status: { $ne: 2 } } },
      { $unwind: '$category_ids' },
      { $group: { _id: '$category_ids', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map<string, number>();
  for (const row of counts) {
    countMap.set(String(row._id), row.count);
  }

  const total_pages = Math.max(1, Math.ceil(total_results / limit));
  const results = categories.map((c: any) => ({
    ...c,
    id: String(c._id),
    parent_id: c.parent_id ? String(c.parent_id) : null,
    product_count: countMap.get(String(c._id)) || 0,
  }));

  return {
    status: httpStatus.OK,
    message: 'Categories fetched successfully.',
    data: {
      results,
      categories: results, // backward compat
      page,
      limit,
      total_pages,
      total_results,
    },
  };
}

export async function createCategory(body: Record<string, any>) {
  const name = String(body.name || '').trim();
  const slug = slugify(body.slug || name);
  if (!slug) throw new ApiError(httpStatus.BAD_REQUEST, 'Valid category name or slug is required');

  const existing = await Category.findOne({ slug }).lean();
  if (existing) throw new ApiError(httpStatus.CONFLICT, 'Category slug already exists');

  const parentId = body.parent_id ? String(body.parent_id) : null;
  const level = await computeLevel(parentId);

  const category = await Category.create({
    name,
    slug,
    parent_id: parentId ? new mongoose.Types.ObjectId(parentId) : null,
    level,
    description: body.description || '',
    image: body.image || '',
    sort_order: Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0,
    status: body.status === 0 ? 0 : 1,
    rule: body.rule || {},
  });

  await recomputeAllProductCategoriesAndSearch();
  invalidateCatalogSnapshot();

  return {
    status: httpStatus.CREATED,
    message: 'Category created successfully.',
    data: { category },
  };
}

export async function updateCategory(categoryId: string, body: Record<string, any>) {
  const category = await Category.findById(categoryId);
  if (!category) throw new ApiError(httpStatus.NOT_FOUND, 'Category not found');

  if (body.name !== undefined) category.name = String(body.name).trim();
  if (body.slug !== undefined && body.slug !== category.slug) {
    const productCount = await Product.countDocuments({
      status: { $ne: 2 },
      category_ids: category._id,
    });
    if (productCount > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'Category slug cannot be changed once products belong to it',
      );
    }
    category.slug = slugify(body.slug);
  }
  if (body.parent_id !== undefined) {
    const nextParent = body.parent_id ? String(body.parent_id) : null;
    if (nextParent === String(category._id)) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Category cannot be its own parent');
    }
    category.level = await computeLevel(nextParent);
    category.parent_id = nextParent ? new mongoose.Types.ObjectId(nextParent) : null;
  }
  if (body.description !== undefined) category.description = String(body.description);
  if (body.image !== undefined) category.image = String(body.image);
  if (body.sort_order !== undefined) category.sort_order = Number(body.sort_order);
  if (body.status !== undefined) category.status = body.status === 0 ? 0 : 1;
  if (body.rule !== undefined) category.rule = body.rule;

  await category.save();
  await recomputeAllProductCategoriesAndSearch();
  invalidateCatalogSnapshot();

  return {
    status: httpStatus.OK,
    message: 'Category updated successfully.',
    data: { category },
  };
}

export async function reorderCategories(orderedIds: string[]) {
  await Promise.all(
    orderedIds.map((id, idx) =>
      mongoose.Types.ObjectId.isValid(id)
        ? Category.updateOne({ _id: id }, { $set: { sort_order: idx } })
        : Promise.resolve(),
    ),
  );
  invalidateCatalogSnapshot();
  return {
    status: httpStatus.OK,
    message: 'Categories reordered successfully.',
  };
}

export async function deleteCategory(categoryId: string) {
  const category = await Category.findById(categoryId);
  if (!category) throw new ApiError(httpStatus.NOT_FOUND, 'Category not found');

  const [childCount, productCount] = await Promise.all([
    Category.countDocuments({ parent_id: category._id }),
    Product.countDocuments({ status: { $ne: 2 }, category_ids: category._id }),
  ]);

  if (childCount > 0) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      'Cannot delete a category that has subcategories. Deactivate it or remove subcategories first.',
    );
  }
  if (productCount > 0) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Cannot delete category with ${productCount} linked product(s). Deactivate it instead.`,
    );
  }

  await category.deleteOne();
  invalidateCatalogSnapshot();

  return {
    status: httpStatus.OK,
    message: 'Category deleted.',
  };
}

export async function recomputeCategories() {
  const updated = await recomputeAllProductCategoriesAndSearch();
  invalidateCatalogSnapshot();
  return {
    status: httpStatus.OK,
    message: `Recomputed categories and search tokens for ${updated} product(s).`,
    data: { updated },
  };
}
