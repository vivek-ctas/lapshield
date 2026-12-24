import { Router, type Request, type Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync.js';
import { Product } from '../models/product.model.js';
import { BlogPost } from '../models/blog-post.model.js';
import { ContentSection } from '../models/content-section.model.js';
import { ApiError } from '../utils/ApiError.js';
import { validate } from '../middlewares/validate.js';
import { publicOrderLimiter, publicLeadLimiter } from '../middlewares/rateLimiter.js';
import * as orderValidation from '../validations/order.validation.js';
import * as orderController from '../controllers/order.controller.js';
import * as leadValidation from '../validations/lead.validation.js';
import * as leadController from '../controllers/lead.controller.js';
import * as settingsService from '../services/settings.service.js';

const router = Router();

function serializePublicProduct(p: any) {
  return {
    id: p._id,
    slug: p.slug,
    name: p.name,
    subtitle: p.subtitle,
    ribbon: p.ribbon,
    price: p.price,
    compare_at_price: p.compare_at_price,
    image: p.images?.[0]?.url || '',
    images: p.images || [],
    fullHtml: p.full_html || p.description || '',
    size: p.size,
    type: p.product_type,
    description: p.short_description || p.subtitle || '',
    is_available: p.is_available,
  };
}

function serializePublicBlog(b: any) {
  return {
    slug: b.slug,
    title: b.title,
    description: b.excerpt,
    date: b.published_at ? new Date(b.published_at).toLocaleDateString('en-US') : '',
    readTime: b.read_time || '1 min read',
    image: b.cover_image,
    content: b.content || '',
  };
}

router.get(
  '/bootstrap',
  catchAsync(async (_req: Request, res: Response) => {
    const [settings, sections, products, blog] = await Promise.all([
      settingsService.getSettings(),
      ContentSection.find({}).sort({ key: 1 }).lean(),
      Product.find({ status: 1 }).sort({ sort_order: 1, created_at: 1 }).lean(),
      BlogPost.find({ status: 1 })
        .sort({ published_at: -1, created_at: -1 })
        .lean(),
    ]);

    const sectionMap: Record<string, any[]> = {};
    for (const s of sections) {
      sectionMap[s.key] = s.items || [];
    }

    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.status(200).json({
      status: 200,
      message: 'Bootstrap data fetched successfully.',
      data: {
        brand: settings.brand,
        shipping: settings.shipping,
        sections: sectionMap,
        products: products.map(serializePublicProduct),
        blog: blog.map(serializePublicBlog),
      },
    });
  }),
);

router.get(
  '/products',
  catchAsync(async (_req: Request, res: Response) => {
    const products = await Product.find({ status: 1 }).sort({ sort_order: 1, created_at: 1 }).lean();
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.status(200).json({
      status: 200,
      message: 'Products fetched successfully.',
      data: { products: products.map(serializePublicProduct) },
    });
  }),
);

router.get(
  '/products/:slug',
  catchAsync(async (req: Request, res: Response) => {
    const product = await Product.findOne({ slug: req.params.slug, status: 1 }).lean();
    if (!product) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Product not found');
    }
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.status(200).json({
      status: 200,
      message: 'Product fetched successfully.',
      data: { product: serializePublicProduct(product) },
    });
  }),
);

router.get(
  '/blog',
  catchAsync(async (_req: Request, res: Response) => {
    const posts = await BlogPost.find({ status: 1 })
      .sort({ published_at: -1, created_at: -1 })
      .lean();
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.status(200).json({
      status: 200,
      message: 'Blog posts fetched successfully.',
      data: { posts: posts.map(serializePublicBlog) },
    });
  }),
);

router.get(
  '/blog/:slug',
  catchAsync(async (req: Request, res: Response) => {
    const post = await BlogPost.findOne({ slug: req.params.slug, status: 1 }).lean();
    if (!post) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');
    }
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.status(200).json({
      status: 200,
      message: 'Blog post fetched successfully.',
      data: { post: serializePublicBlog(post) },
    });
  }),
);

router.post(
  '/cart/quote',
  validate(orderValidation.quoteCart),
  orderController.quoteCart,
);

router.post(
  '/orders',
  publicOrderLimiter,
  validate(orderValidation.createPublicOrder),
  orderController.createPublicOrder,
);

router.post(
  '/leads',
  publicLeadLimiter,
  validate(leadValidation.createPublicLead),
  leadController.createPublicLead,
);

export const publicRouter = router;
