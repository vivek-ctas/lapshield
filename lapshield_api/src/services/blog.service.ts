import httpStatus from 'http-status';
import { BlogPost } from '../models/blog-post.model.js';
import { ApiError } from '../utils/ApiError.js';
import type { PaginateOptions } from '../models/plugins/paginate.plugin.js';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const queryBlogPosts = async (filter: Record<string, any>, options: PaginateOptions) => {
  const query: Record<string, any> = { status: { $ne: 2 } };
  if (filter.status !== undefined) query.status = Number(filter.status);
  if (filter.search) {
    const regex = new RegExp(String(filter.search).trim(), 'i');
    query.$or = [{ title: regex }, { slug: regex }, { excerpt: regex }];
  }
  const result = await BlogPost.paginate(query, {
    sortBy: 'published_at:desc,created_at:desc',
    limit: 50,
    ...options,
  });
  return {
    status: httpStatus.OK,
    message: 'Blog posts fetched successfully.',
    data: result,
  };
};

export const getBlogPostById = async (postId: string) => {
  const post = await BlogPost.findOne({ _id: postId, status: { $ne: 2 } });
  if (!post) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');
  }
  return post;
};

export const createBlogPost = async (body: Record<string, any>) => {
  const baseSlug = body.slug || slugify(body.title);
  let slug = baseSlug;
  let counter = 1;
  while (await BlogPost.exists({ slug })) {
    slug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  const published_at =
    body.published_at || (body.status === 1 || body.status === undefined ? new Date() : undefined);

  const post = await BlogPost.create({ ...body, slug, published_at });
  return {
    status: httpStatus.CREATED,
    message: 'Blog post created successfully.',
    data: { post },
  };
};

export const updateBlogPostById = async (postId: string, body: Record<string, any>) => {
  const post = await getBlogPostById(postId);
  if (body.slug && body.slug !== post.slug) {
    const exists = await BlogPost.exists({ slug: body.slug, _id: { $ne: postId } });
    if (exists) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Slug is already in use');
    }
  }
  Object.assign(post, body);
  if (post.status === 1 && !post.published_at) {
    post.published_at = new Date();
  }
  await post.save();
  return {
    status: httpStatus.OK,
    message: 'Blog post updated successfully.',
    data: { post },
  };
};

export const updateBlogPostStatus = async (postId: string, status: number) => {
  const post = await getBlogPostById(postId);
  post.status = status;
  if (status === 1 && !post.published_at) {
    post.published_at = new Date();
  }
  await post.save();
  return {
    status: httpStatus.OK,
    message: status === 1 ? 'Blog post published.' : 'Blog post moved to draft.',
    data: { post },
  };
};

export const deleteBlogPostById = async (postId: string) => {
  const post = await getBlogPostById(postId);
  post.status = 2;
  await post.save();
  return {
    status: httpStatus.OK,
    message: 'Blog post deleted successfully.',
    data: { post },
  };
};
