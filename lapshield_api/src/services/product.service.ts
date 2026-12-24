import httpStatus from 'http-status';
import { Product } from '../models/product.model.js';
import { ApiError } from '../utils/ApiError.js';
import type { PaginateOptions } from '../models/plugins/paginate.plugin.js';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const queryProducts = async (filter: Record<string, any>, options: PaginateOptions) => {
  const query: Record<string, any> = { status: { $ne: 2 } };
  if (filter.status !== undefined) query.status = Number(filter.status);
  if (filter.size) query.size = filter.size;
  if (filter.search) {
    const regex = new RegExp(String(filter.search).trim(), 'i');
    query.$or = [{ name: regex }, { slug: regex }, { subtitle: regex }];
  }
  const result = await Product.paginate(query, {
    sortBy: 'sort_order:asc,created_at:desc',
    limit: 50,
    ...options,
  });
  return {
    status: httpStatus.OK,
    message: 'Products fetched successfully.',
    data: result,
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

  const maxSortDoc = await Product.findOne({ status: { $ne: 2 } }).sort({ sort_order: -1 }).select('sort_order');
  const sort_order = body.sort_order ?? ((maxSortDoc?.sort_order ?? 0) + 1);

  const product = await Product.create({ ...body, slug, sort_order });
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
  Object.assign(product, body);
  await product.save();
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
  return {
    status: httpStatus.OK,
    message: 'Product deleted successfully.',
    data: { product },
  };
};

export const reorderProducts = async (orderedIds: string[]) => {
  await Promise.all(
    orderedIds.map((id, idx) =>
      Product.updateOne({ _id: id, status: { $ne: 2 } }, { $set: { sort_order: idx + 1 } }),
    ),
  );
  return {
    status: httpStatus.OK,
    message: 'Products reordered successfully.',
  };
};
