import mongoose from 'mongoose';
import config from '../config/config.js';
import { logger } from '../config/logger.js';
import { Category, type ICategoryRule } from '../models/category.model.js';

interface SeedCatNode {
  name: string;
  slug: string;
  rule: ICategoryRule;
  children?: SeedCatNode[];
}

export const CATEGORY_TREE_SEED: SeedCatNode = {
  name: 'Screen Protectors',
  slug: 'screen-protectors',
  rule: {},
  children: [
    {
      name: 'Laptop Screen Protectors',
      slug: 'laptop-screen-protectors',
      rule: { device_type: 'laptop', privacy: null },
      children: [
        {
          name: 'MacBook Screen Protectors',
          slug: 'macbook-screen-protectors',
          rule: { device_type: 'laptop', brand: 'Apple', privacy: null },
        },
        {
          name: 'Dell Laptop Screen Protectors',
          slug: 'dell-laptop-screen-protectors',
          rule: { device_type: 'laptop', brand: 'Dell', privacy: null },
        },
        {
          name: 'HP Laptop Screen Protectors',
          slug: 'hp-laptop-screen-protectors',
          rule: { device_type: 'laptop', brand: 'HP', privacy: null },
        },
        {
          name: 'Lenovo Laptop Screen Protectors',
          slug: 'lenovo-laptop-screen-protectors',
          rule: { device_type: 'laptop', brand: 'Lenovo', privacy: null },
        },
        {
          name: 'Asus Laptop Screen Protectors',
          slug: 'asus-laptop-screen-protectors',
          rule: { device_type: 'laptop', brand: 'Asus', privacy: null },
        },
        {
          name: 'Acer Laptop Screen Protectors',
          slug: 'acer-laptop-screen-protectors',
          rule: { device_type: 'laptop', brand: 'Acer', privacy: null },
        },
        {
          name: 'Samsung Laptop Screen Protectors',
          slug: 'samsung-laptop-screen-protectors',
          rule: { device_type: 'laptop', brand: 'Samsung', privacy: null },
        },
        {
          name: 'Other Laptop Screen Protectors',
          slug: 'other-laptop-screen-protectors',
          rule: { device_type: 'laptop', other: true, privacy: null },
        },
      ],
    },
    {
      name: 'Privacy Screen Filters',
      slug: 'privacy-screen-filters',
      rule: { privacy: true },
      children: [
        {
          name: 'MacBook Privacy Filters',
          slug: 'macbook-privacy-filters',
          rule: { device_type: 'laptop', brand: 'Apple', privacy: true },
        },
        {
          name: 'Dell Privacy Filters',
          slug: 'dell-privacy-filters',
          rule: { device_type: 'laptop', brand: 'Dell', privacy: true },
        },
        {
          name: 'HP Privacy Filters',
          slug: 'hp-privacy-filters',
          rule: { device_type: 'laptop', brand: 'HP', privacy: true },
        },
        {
          name: 'Lenovo Privacy Filters',
          slug: 'lenovo-privacy-filters',
          rule: { device_type: 'laptop', brand: 'Lenovo', privacy: true },
        },
        {
          name: 'Asus Privacy Filters',
          slug: 'asus-privacy-filters',
          rule: { device_type: 'laptop', brand: 'Asus', privacy: true },
        },
      ],
    },
    {
      name: 'Tablet Screen Protectors',
      slug: 'tablet-screen-protectors',
      rule: { device_type: 'tablet', privacy: null },
      children: [
        {
          name: 'Apple iPad',
          slug: 'apple-ipad-screen-protectors',
          rule: { device_type: 'tablet', brand: 'Apple', privacy: null },
        },
        {
          name: 'Samsung Galaxy Tab',
          slug: 'samsung-galaxy-tab-screen-protectors',
          rule: { device_type: 'tablet', brand: 'Samsung', privacy: null },
        },
        {
          name: 'Other Tablets',
          slug: 'other-tablet-screen-protectors',
          rule: { device_type: 'tablet', other: true, privacy: null },
        },
      ],
    },
    {
      name: 'Mobile Screen Protectors',
      slug: 'mobile-screen-protectors',
      rule: { device_type: 'mobile', privacy: null },
      children: [
        {
          name: 'Apple iPhone',
          slug: 'apple-iphone-screen-protectors',
          rule: { device_type: 'mobile', brand: 'Apple', privacy: null },
        },
        {
          name: 'Samsung',
          slug: 'samsung-mobile-screen-protectors',
          rule: { device_type: 'mobile', brand: 'Samsung', privacy: null },
        },
        {
          name: 'Other Brands',
          slug: 'other-mobile-screen-protectors',
          rule: { device_type: 'mobile', other: true, privacy: null },
        },
      ],
    },
    {
      name: 'Accessories',
      slug: 'accessories',
      rule: { device_type: null, brand: null, privacy: null },
      children: [],
    },
  ],
};

async function upsertNode(
  node: SeedCatNode,
  parentId: mongoose.Types.ObjectId | null,
  level: number,
): Promise<number> {
  const doc = await Category.findOneAndUpdate(
    { slug: node.slug },
    {
      $setOnInsert: {
        name: node.name,
        slug: node.slug,
        parent_id: parentId,
        level,
        status: 1,
        rule: node.rule,
      },
    },
    { upsert: true, returnDocument: 'after' },
  );
  let count = 1;
  for (const child of node.children || []) {
    count += await upsertNode(child, doc._id as mongoose.Types.ObjectId, level + 1);
  }
  return count;
}

export async function seedCategories() {
  const total = await upsertNode(CATEGORY_TREE_SEED, null, 0);
  logger.info(`[SEED] Upserted ${total} categories in hierarchy.`);
}

const isDirectRun =
  process.argv[1]?.endsWith('seed-categories.ts') ||
  process.argv[1]?.endsWith('seed-categories.js');
if (isDirectRun) {
  mongoose
    .connect(config.mongoose.url)
    .then(() => seedCategories())
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error(err);
      process.exit(1);
    });
}
