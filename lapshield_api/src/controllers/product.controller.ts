import type { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import { pick } from '../utils/pick.js';
import * as productService from '../services/product.service.js';

export const getProducts = catchAsync(async (req: Request, res: Response) => {
  const filter = pick(req.query as Record<string, any>, [
    'status',
    'size',
    'search',
    'brand',
    'needs_details',
  ]);
  const options = pick(req.query as Record<string, any>, ['sortBy', 'limit', 'page']);
  if (options.limit !== undefined) options.limit = Number(options.limit);
  if (options.page !== undefined) options.page = Number(options.page);
  const result = await productService.queryProducts(filter, options);
  res.status(result.status).json(result);
});

export const getProduct = catchAsync(async (req: Request, res: Response) => {
  const product = await productService.getProductById(req.params.productId as string);
  res.status(200).json({ status: 200, message: 'Product fetched successfully.', data: { product } });
});

export const createProduct = catchAsync(async (req: Request, res: Response) => {
  const result = await productService.createProduct(req.body);
  res.status(result.status).json(result);
});

export const updateProduct = catchAsync(async (req: Request, res: Response) => {
  const result = await productService.updateProductById(req.params.productId as string, req.body);
  res.status(result.status).json(result);
});

export const updateProductStatus = catchAsync(async (req: Request, res: Response) => {
  const result = await productService.updateProductStatus(
    req.params.productId as string,
    req.body.status,
  );
  res.status(result.status).json(result);
});

export const deleteProduct = catchAsync(async (req: Request, res: Response) => {
  const result = await productService.deleteProductById(req.params.productId as string);
  res.status(result.status).json(result);
});

export const reorderProducts = catchAsync(async (req: Request, res: Response) => {
  const result = await productService.reorderProducts(req.body.orderedIds);
  res.status(result.status).json(result);
});

export const exportProducts = catchAsync(async (_req: Request, res: Response) => {
  const csv = await productService.exportProductsCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="lapshield-products.csv"');
  res.status(200).send(csv);
});

export const importProducts = catchAsync(async (req: Request, res: Response) => {
  const dryRun = req.query.dry_run !== 'false';
  const csvText = typeof req.body?.csv === 'string' ? req.body.csv : '';
  const result = await productService.importProductsCsv(csvText, dryRun);
  res.status(result.status).json(result);
});
