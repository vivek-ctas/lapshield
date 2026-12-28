import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import config from '../config/config.js';
import { logger } from '../config/logger.js';
import { Product } from '../models/product.model.js';
import { Brand } from '../models/brand.model.js';
import { Category, type ICategory } from '../models/category.model.js';
import { deriveIsPrivacy, parseScreenSize } from '../config/catalog-constants.js';
import { computeProductCategoryIds } from '../services/category-rules.service.js';
import { buildProductSearchFields } from '../services/search-normalizer.js';
import { seedBrands } from './seed-brands.js';
import { seedCategories } from './seed-categories.js';

function inferFromName(name: string) {
  const lower = name.toLowerCase();
  let brand = '';
  let device_name = '';
  let device_type: 'laptop' | 'tablet' | 'mobile' = 'laptop';
  let confidence: 'high' | 'medium' | 'low' = 'low';

  if (lower.includes('macbook pro')) {
    brand = 'Apple';
    device_name = 'MacBook Pro';
    confidence = 'high';
  } else if (lower.includes('macbook air')) {
    brand = 'Apple';
    device_name = 'MacBook Air';
    confidence = 'high';
  } else if (lower.includes('macbook')) {
    brand = 'Apple';
    device_name = 'MacBook';
    confidence = 'high';
  } else if (lower.includes('ipad')) {
    brand = 'Apple';
    device_name = 'iPad';
    device_type = 'tablet';
    confidence = 'high';
  } else if (lower.includes('iphone')) {
    brand = 'Apple';
    device_name = 'iPhone';
    device_type = 'mobile';
    confidence = 'high';
  } else if (lower.includes('dell')) {
    brand = 'Dell';
    confidence = 'high';
  } else if (/\bhp\b/.test(lower)) {
    brand = 'HP';
    confidence = 'high';
  } else if (lower.includes('lenovo') || lower.includes('thinkpad') || lower.includes('ideapad')) {
    brand = 'Lenovo';
    confidence = 'high';
  } else if (lower.includes('asus') || lower.includes('zenbook') || lower.includes('vivobook')) {
    brand = 'Asus';
    confidence = 'high';
  } else if (lower.includes('acer')) {
    brand = 'Acer';
    confidence = 'high';
  } else if (lower.includes('samsung')) {
    brand = 'Samsung';
    confidence = 'medium';
  }

  let finish = '';
  if (lower.includes('matte') || lower.includes('anti-glare') || lower.includes('anti glare')) {
    finish = 'Matte';
  } else if (lower.includes('glossy') || lower.includes('clear')) {
    finish = 'Glossy';
  }

  return { brand, device_name, device_type, finish, confidence };
}

export async function runBackfill(apply = false) {
  await seedBrands();
  await seedCategories();

  const [brands, categories, products] = await Promise.all([
    Brand.find({ status: 1 }).lean(),
    Category.find({ status: 1 }).lean(),
    Product.find({ status: { $ne: 2 } }),
  ]);

  const brandByName = new Map(brands.map((b) => [b.name.toLowerCase(), b]));
  const rows: string[] = [
    'slug,name,confidence,proposed_brand,proposed_device_type,proposed_device_name,proposed_screen_size,proposed_finish,is_privacy',
  ];

  let updated = 0;
  for (const prod of products) {
    const inferred = inferFromName(prod.name);
    const screenSize = prod.screen_size ?? parseScreenSize(prod.size);
    const isPrivacy = deriveIsPrivacy(prod.product_type);

    rows.push(
      [
        prod.slug,
        `"${prod.name.replace(/"/g, '""')}"`,
        inferred.confidence,
        prod.brand || inferred.brand,
        prod.device_type || inferred.device_type,
        prod.device_name || inferred.device_name,
        screenSize ?? '',
        prod.finish || inferred.finish,
        String(isPrivacy),
      ].join(','),
    );

    if (apply) {
      if (!prod.screen_size && screenSize) prod.screen_size = screenSize;
      prod.is_privacy = isPrivacy;
      if (!prod.finish && inferred.finish) prod.finish = inferred.finish;
      if (inferred.confidence === 'high') {
        if (!prod.brand && inferred.brand) prod.brand = inferred.brand;
        if (!prod.device_name && inferred.device_name) prod.device_name = inferred.device_name;
        if (!prod.device_type) prod.device_type = inferred.device_type;
      }
      if (prod.brand && !prod.brand_id) {
        const b = brandByName.get(prod.brand.toLowerCase());
        if (b) prod.brand_id = b._id as mongoose.Types.ObjectId;
      }
      prod.category_ids = computeProductCategoryIds(prod, categories as ICategory[]);
      const bDoc = prod.brand ? brandByName.get(prod.brand.toLowerCase()) : undefined;
      const { search_text, search_tokens } = buildProductSearchFields(prod, bDoc?.aliases || []);
      prod.search_text = search_text;
      prod.search_tokens = search_tokens;
      await prod.save();
      updated += 1;
    }
  }

  const reportPath = path.join(process.cwd(), 'backfill-report.csv');
  fs.writeFileSync(reportPath, rows.join('\n'), 'utf8');
  logger.info(
    `[BACKFILL] ${apply ? `Applied updates to ${updated} products.` : 'Dry run complete.'} Report: ${reportPath}`,
  );
}

const isDirectRun =
  process.argv[1]?.endsWith('backfill-products.ts') ||
  process.argv[1]?.endsWith('backfill-products.js');
if (isDirectRun) {
  const apply = process.argv.includes('--apply');
  mongoose
    .connect(config.mongoose.url)
    .then(() => runBackfill(apply))
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error(err);
      process.exit(1);
    });
}
