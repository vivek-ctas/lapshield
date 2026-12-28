import { Router, type Request, type Response } from 'express';
import { auth } from '../middlewares/auth.js';
import { catchAsync } from '../utils/catchAsync.js';
import {
  ASPECT_RATIOS,
  DEVICE_TYPES,
  FINISH_TYPES,
  PRODUCT_TYPES,
} from '../config/catalog-constants.js';
import { Product } from '../models/product.model.js';
import { Brand } from '../models/brand.model.js';

const router = Router();

router.get(
  '/product-options',
  auth('manageProducts'),
  catchAsync(async (_req: Request, res: Response) => {
    const [brands, devices, series] = await Promise.all([
      Brand.find({ status: 1 }).sort({ sort_order: 1, name: 1 }).lean(),
      Product.distinct('device_name', { status: { $ne: 2 }, device_name: { $nin: ['', null] } }),
      Product.distinct('series', { status: { $ne: 2 }, series: { $nin: ['', null] } }),
    ]);

    res.status(200).json({
      status: 200,
      message: 'Product options fetched.',
      data: {
        device_types: DEVICE_TYPES,
        product_types: PRODUCT_TYPES,
        aspect_ratios: ASPECT_RATIOS,
        finish_types: FINISH_TYPES,
        brands: brands.map((b: any) => ({ id: String(b._id), name: b.name, slug: b.slug })),
        devices: (devices as string[]).filter(Boolean).sort(),
        series: (series as string[]).filter(Boolean).sort(),
      },
    });
  }),
);

export const metaRouter = router;
