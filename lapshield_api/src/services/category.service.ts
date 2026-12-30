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

type CategoryListOptions = {
  q?: string;
  status?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
};

function parseSort(sortBy?: string): Record<string, 1 | -1> {
  const fallback: Record<string, 1 | -1> = { level: 1, name: 1 };
  if (!sortBy) return fallback;
  const [field, dir] = String(sortBy).split(':');
  const allowed = new Set(['name', 'slug', 'level', 'status', 'created_at']);
  if (!field || !allowed.has(field)) return fallback;
  const sort: Record<string, 1 | -1> = { [field]: dir === 'desc' ? -1 : 1 };
  // keep deterministic tiebreakers
  if (field !== 'name') sort.name = 1;
  return sort;
}

export async function listCategories(options: CategoryListOptions = {}) {
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 100));
  const filter: Record<string, any> = {};
  if (options.q && options.q.trim()) {
    const rx = new RegExp(options.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { slug: rx }];
  }
  if (options.status === '0' || options.status === '1') filter.status = Number(options.status);

  const sort = parseSort(options.sortBy);
  const [total_results, categories, counts] = await Promise.all([
    Category.countDocuments(filter),
    Category.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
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
  const results = categories.map((c: any) => {
    const { sort_order: _legacy, ...rest } = c;
    return {
      ...rest,
      id: String(c._id),
      parent_id: c.parent_id ? String(c.parent_id) : null,
      product_count: countMap.get(String(c._id)) || 0,
    };
  });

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
    const nextSlug = slugify(body.slug);
    if (!nextSlug) throw new ApiError(httpStatus.BAD_REQUEST, 'Valid category slug is required');
    const existingSlug = await Category.findOne({
      slug: nextSlug,
      _id: { $ne: category._id },
    }).lean();
    if (existingSlug) throw new ApiError(httpStatus.CONFLICT, 'Category slug already exists');
    category.slug = nextSlug;
  }
  if (body.parent_id !== undefined) {
    const nextParent = body.parent_id ? String(body.parent_id) : null;
    const currentParent = category.parent_id ? String(category.parent_id) : null;
    if (nextParent !== currentParent) {
      if (nextParent === String(category._id)) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Category cannot be its own parent');
      }
      const nextLevel = await computeLevel(nextParent);
      // Prevent cycles and moving a category with children beyond the 3-level limit.
      const allCats = await Category.find({}).select('_id parent_id').lean();
      const childrenByParent = new Map<string, string[]>();
      for (const c of allCats) {
        if (!c.parent_id) continue;
        const pid = String(c.parent_id);
        const arr = childrenByParent.get(pid) || [];
        arr.push(String(c._id));
        childrenByParent.set(pid, arr);
      }
      const descendantIds: string[] = [];
      const queue: string[] = [String(category._id)];
      while (queue.length > 0) {
        const curr = queue.shift()!;
        const kids = childrenByParent.get(curr) || [];
        for (const kid of kids) {
          descendantIds.push(kid);
          queue.push(kid);
        }
      }
      if (nextParent && descendantIds.includes(nextParent)) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          'Category cannot be moved under its own subcategory',
        );
      }
      if (descendantIds.length > 0 && nextLevel > 1) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          'A category with subcategories must be at Root or Level 1 so the 3-level limit is kept',
        );
      }
      category.level = nextLevel;
      category.parent_id = nextParent ? new mongoose.Types.ObjectId(nextParent) : null;
    }
  }
  if (body.status !== undefined) {
    const nextStatus = body.status === 0 ? 0 : 1;
    // Collect all descendant category IDs (Level 0 -> Level 1 -> Level 2)
    const allCats = await Category.find({}).select('_id parent_id status').lean();
    const childrenByParent = new Map<string, string[]>();
    for (const c of allCats) {
      if (!c.parent_id) continue;
      const pid = String(c.parent_id);
      const arr = childrenByParent.get(pid) || [];
      arr.push(String(c._id));
      childrenByParent.set(pid, arr);
    }
    const descendantIds: string[] = [];
    const queue: string[] = [String(category._id)];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const kids = childrenByParent.get(curr) || [];
      for (const kid of kids) {
        descendantIds.push(kid);
        queue.push(kid);
      }
    }

    if (nextStatus === 1 && category.parent_id) {
      const parent = allCats.find((c: any) => String(c._id) === String(category.parent_id));
      if (parent && Number((parent as any).status) === 0) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          'Cannot activate this category while its parent category is inactive. Activate the parent first.',
        );
      }
    }

    if (nextStatus === 0) {
      const checkObjectIds = [
        category._id,
        ...descendantIds.map((id) => new mongoose.Types.ObjectId(id)),
      ];
      const inUseCount = await Product.countDocuments({
        status: { $ne: 2 },
        $or: [
          { category_ids: { $in: checkObjectIds } },
          { category_overrides: { $in: checkObjectIds } },
        ],
      });
      if (inUseCount > 0) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          `Cannot deactivate this category because ${inUseCount} product(s) are currently using it or its subcategories.`,
        );
      }
    }

    category.status = nextStatus;
    if (descendantIds.length > 0) {
      await Category.updateMany(
        { _id: { $in: descendantIds.map((id) => new mongoose.Types.ObjectId(id)) } },
        { $set: { status: nextStatus } },
      );
    }
  }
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
