import { Router, type Request, type Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync.js';
import { Brand } from '../models/brand.model.js';
import { Product } from '../models/product.model.js';
import { BlogPost } from '../models/blog-post.model.js';
import { ContentSection } from '../models/content-section.model.js';
import { Device } from '../models/device.model.js';
import { ApiError } from '../utils/ApiError.js';
import { validate } from '../middlewares/validate.js';
import {
  publicCatalogLimiter,
  publicLeadLimiter,
  publicOrderLimiter,
  publicSearchLimiter,
} from '../middlewares/rateLimiter.js';
import {
  getPublicCategoryTree,
  queryCatalog,
  searchAutocomplete,
} from '../services/catalog-snapshot.service.js';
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
    screen_size: p.screen_size,
    type: p.product_type,
    is_privacy: Boolean(p.is_privacy),
    device_type: p.device_type || 'laptop',
    brand: p.brand || '',
    device_name: p.device_name || '',
    series: p.series || '',
    model_numbers: Array.isArray(p.model_numbers) ? p.model_numbers : [],
    model_years: Array.isArray(p.model_years) ? p.model_years : [],
    aspect_ratio: p.aspect_ratio || '',
    finish: p.finish || '',
    features: Array.isArray(p.features) ? p.features : [],
    specs: p.specs || {},
    meta_title: p.meta_title || '',
    meta_description: p.meta_description || '',
    description: p.subtitle || p.description || '',
    is_available: p.is_available,
    created_at: p.created_at,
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
      Product.find({ status: 1 }).sort({ created_at: -1 }).lean(),
      BlogPost.find({ status: 1 }).sort({ published_at: -1, created_at: -1 }).lean(),
    ]);

    const sectionMap: Record<string, any[]> = {};
    for (const s of sections) {
      sectionMap[s.key] = s.items || [];
    }

    res.set('Cache-Control', 'no-store');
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

function splitCsv(val: unknown, max = 20): string[] | undefined {
  if (typeof val !== 'string' || !val.trim()) return undefined;
  const list = val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
  return list.length ? list : undefined;
}

router.get(
  '/search',
  publicSearchLimiter,
  catchAsync(async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    if (q.length < 2) {
      res.status(200).json({
        status: 200,
        message: 'Query too short.',
        data: { products: [], categories: [], brands: [], did_you_mean: null, relaxed: false },
      });
      return;
    }
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? Math.min(20, Math.max(1, rawLimit)) : 8;
    const data = await searchAutocomplete(q, limit);
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.status(200).json({
      status: 200,
      message: 'Search results fetched.',
      data,
    });
  }),
);

router.get(
  '/catalog',
  publicCatalogLimiter,
  catchAsync(async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : undefined;
    const category =
      typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 100) : undefined;
    const yearStrings = splitCsv(req.query.year);
    const years = yearStrings
      ?.map((y) => Number(y))
      .filter((n) => Number.isInteger(n) && n >= 1990 && n <= 2100);
    const privacyParam = req.query.privacy;
    const privacy = privacyParam === 'true' ? true : privacyParam === 'false' ? false : undefined;
    const availParam = req.query.availability;
    const availability =
      availParam === 'in_stock' || availParam === 'out_of_stock' ? availParam : undefined;
    const minPrice =
      req.query.min_price !== undefined && req.query.min_price !== ''
        ? Number(req.query.min_price)
        : undefined;
    const maxPrice =
      req.query.max_price !== undefined && req.query.max_price !== ''
        ? Number(req.query.max_price)
        : undefined;
    const page = Number.isFinite(Number(req.query.page)) ? Math.max(1, Number(req.query.page)) : 1;
    const limit = Number.isFinite(Number(req.query.limit))
      ? Math.min(48, Math.max(1, Number(req.query.limit)))
      : 12;

    const data = await queryCatalog({
      q,
      category,
      brand: splitCsv(req.query.brand),
      device: splitCsv(req.query.device),
      model_number: splitCsv(req.query.model_number),
      series: splitCsv(req.query.series),
      size: splitCsv(req.query.size),
      year: years?.length ? years : undefined,
      aspect_ratio: splitCsv(req.query.aspect_ratio),
      type: splitCsv(req.query.type),
      finish: splitCsv(req.query.finish),
      privacy,
      availability,
      device_type: splitCsv(req.query.device_type),
      min_price: minPrice !== undefined && Number.isFinite(minPrice) ? minPrice : undefined,
      max_price: maxPrice !== undefined && Number.isFinite(maxPrice) ? maxPrice : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      page,
      limit,
    });

    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.status(200).json({
      status: 200,
      message: 'Catalog fetched successfully.',
      data,
    });
  }),
);

router.get(
  '/categories',
  catchAsync(async (req: Request, res: Response) => {
    const hideEmpty = req.query.include_empty !== 'true';
    const categories = await getPublicCategoryTree(hideEmpty);
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.status(200).json({
      status: 200,
      message: 'Categories fetched successfully.',
      data: { categories },
    });
  }),
);

async function getInactiveBrandSet(): Promise<Set<string>> {
  const inactive = await Brand.find({ status: 0 }).select('name').lean();
  return new Set(inactive.map((b: any) => String(b.name).toLowerCase()));
}

router.get(
  '/devices',
  catchAsync(async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const brand = typeof req.query.brand === 'string' ? req.query.brand.trim() : '';
    const filter: Record<string, any> = { status: 1 };
    if (brand) filter.brand = new RegExp(`^${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ brand: rx }, { device_name: rx }, { series: rx }, { model_number: rx }];
    }
    const [rawDevices, inactiveBrands] = await Promise.all([
      Device.find(filter).sort({ brand: 1, device_name: 1 }).limit(100).lean(),
      getInactiveBrandSet(),
    ]);
    const devices = rawDevices.filter(
      (d: any) => !d.brand || !inactiveBrands.has(String(d.brand).toLowerCase()),
    );
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.status(200).json({
      status: 200,
      message: 'Devices fetched successfully.',
      data: {
        devices: devices.map((d: any) => ({
          id: String(d._id),
          brand: d.brand,
          device_name: d.device_name,
          series: d.series || '',
          model_number: d.model_number,
          model_years: d.model_years || [],
          screen_size: d.screen_size,
          aspect_ratio: d.aspect_ratio || '',
          device_type: d.device_type || 'laptop',
          compatible_product_ids: (d.compatible_product_ids || []).map(String),
        })),
      },
    });
  }),
);

router.get(
  '/devices/check',
  catchAsync(async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const productId = typeof req.query.product_id === 'string' ? req.query.product_id.trim() : '';
    if (!q || q.length < 2) {
      res.status(200).json({
        status: 200,
        message: 'Provide a device name or model number.',
        data: { matched: false, devices: [], products: [] },
      });
      return;
    }
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const [rawDevices, inactiveBrands] = await Promise.all([
      Device.find({
        status: 1,
        $or: [{ model_number: rx }, { device_name: rx }, { series: rx }, { brand: rx }],
      })
        .sort({ brand: 1, device_name: 1 })
        .limit(10)
        .lean(),
      getInactiveBrandSet(),
    ]);
    const devices = rawDevices.filter(
      (d: any) => !d.brand || !inactiveBrands.has(String(d.brand).toLowerCase()),
    );

    const productIds = new Set<string>();
    for (const d of devices as any[]) {
      for (const pid of d.compatible_product_ids || []) {
        productIds.add(String(pid));
      }
    }

    const rawMatchedProducts = productIds.size
      ? await Product.find({ _id: { $in: Array.from(productIds) }, status: 1 })
          .sort({ created_at: -1 })
          .lean()
      : [];
    const products = rawMatchedProducts.filter(
      (p: any) => !p.brand || !inactiveBrands.has(String(p.brand).toLowerCase()),
    );

    const isCompatibleWithProduct = productId
      ? devices.some((d: any) =>
          (d.compatible_product_ids || []).some((pid: any) => String(pid) === productId),
        )
      : false;

    res.status(200).json({
      status: 200,
      message: 'Device compatibility checked.',
      data: {
        matched: devices.length > 0,
        compatible_with_product: isCompatibleWithProduct,
        devices: devices.map((d: any) => ({
          id: String(d._id),
          brand: d.brand,
          device_name: d.device_name,
          series: d.series || '',
          model_number: d.model_number,
          model_years: d.model_years || [],
          screen_size: d.screen_size,
          aspect_ratio: d.aspect_ratio || '',
          device_type: d.device_type || 'laptop',
          compatible_product_ids: (d.compatible_product_ids || []).map(String),
        })),
        products: products.map(serializePublicProduct),
      },
    });
  }),
);

router.get(
  '/products',
  catchAsync(async (_req: Request, res: Response) => {
    const [rawProducts, inactiveBrands] = await Promise.all([
      Product.find({ status: 1 }).sort({ created_at: -1 }).lean(),
      getInactiveBrandSet(),
    ]);
    const products = rawProducts.filter(
      (p: any) => !p.brand || !inactiveBrands.has(String(p.brand).toLowerCase()),
    );
    res.set('Cache-Control', 'no-store');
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
    const [product, inactiveBrands] = await Promise.all([
      Product.findOne({ slug: req.params.slug, status: 1 }).lean(),
      getInactiveBrandSet(),
    ]);
    if (
      !product ||
      ((product as any).brand && inactiveBrands.has(String((product as any).brand).toLowerCase()))
    ) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Product not found');
    }

    const candidates = await Product.find({
      _id: { $ne: (product as any)._id },
      status: 1,
    })
      .sort({ is_bestseller: -1, created_at: -1 })
      .limit(60)
      .lean();

    const curBrand = String((product as any).brand || '').toLowerCase();
    const curDeviceType = String((product as any).device_type || '').toLowerCase();
    const curProductType = String((product as any).product_type || '').toLowerCase();
    const curScreenSize = Number((product as any).screen_size || (product as any).size || 0);

    const similarProducts = candidates
      .filter((c: any) => !c.brand || !inactiveBrands.has(String(c.brand).toLowerCase()))
      .map((c: any) => {
        let score = 0;
        if (curDeviceType && String(c.device_type || '').toLowerCase() === curDeviceType) {
          score += 4;
        }
        if (curBrand && String(c.brand || '').toLowerCase() === curBrand) {
          score += 3;
        }
        if (curProductType && String(c.product_type || '').toLowerCase() === curProductType) {
          score += 2;
        }
        const candSize = Number(c.screen_size || c.size || 0);
        if (curScreenSize > 0 && candSize > 0 && Math.abs(curScreenSize - candSize) <= 1) {
          score += 2;
        }
        if (c.is_available !== false) score += 1;
        return { item: c, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((entry) => serializePublicProduct(entry.item));

    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      status: 200,
      message: 'Product fetched successfully.',
      data: {
        product: serializePublicProduct(product),
        similar_products: similarProducts,
      },
    });
  }),
);

router.get(
  '/blog',
  catchAsync(async (_req: Request, res: Response) => {
    const posts = await BlogPost.find({ status: 1 })
      .sort({ published_at: -1, created_at: -1 })
      .lean();
    res.set('Cache-Control', 'no-store');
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
    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      status: 200,
      message: 'Blog post fetched successfully.',
      data: { post: serializePublicBlog(post) },
    });
  }),
);

router.post('/cart/quote', validate(orderValidation.quoteCart), orderController.quoteCart);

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
