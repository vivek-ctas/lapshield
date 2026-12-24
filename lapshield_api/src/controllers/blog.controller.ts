import type { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import { pick } from '../utils/pick.js';
import * as blogService from '../services/blog.service.js';

export const getBlogPosts = catchAsync(async (req: Request, res: Response) => {
  const filter = pick(req.query as Record<string, any>, ['status', 'search']);
  const options = pick(req.query as Record<string, any>, ['sortBy', 'limit', 'page']);
  if (options.limit !== undefined) options.limit = Number(options.limit);
  if (options.page !== undefined) options.page = Number(options.page);
  const result = await blogService.queryBlogPosts(filter, options);
  res.status(result.status).json(result);
});

export const getBlogPost = catchAsync(async (req: Request, res: Response) => {
  const post = await blogService.getBlogPostById(req.params.postId as string);
  res.status(200).json({ status: 200, message: 'Blog post fetched successfully.', data: { post } });
});

export const createBlogPost = catchAsync(async (req: Request, res: Response) => {
  const result = await blogService.createBlogPost(req.body);
  res.status(result.status).json(result);
});

export const updateBlogPost = catchAsync(async (req: Request, res: Response) => {
  const result = await blogService.updateBlogPostById(req.params.postId as string, req.body);
  res.status(result.status).json(result);
});

export const updateBlogPostStatus = catchAsync(async (req: Request, res: Response) => {
  const result = await blogService.updateBlogPostStatus(
    req.params.postId as string,
    req.body.status,
  );
  res.status(result.status).json(result);
});

export const deleteBlogPost = catchAsync(async (req: Request, res: Response) => {
  const result = await blogService.deleteBlogPostById(req.params.postId as string);
  res.status(result.status).json(result);
});
