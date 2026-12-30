import mongoose from 'mongoose';
import config from '../config/config.js';
import { logger } from '../config/logger.js';
import { Brand } from '../models/brand.model.js';

/**
 * Brand aliases are *brand-level* spellings only (e.g. `hewlett packard` → HP).
 * Device / series names (`macbook`, `xps`, `thinkpad`, `pavilion`, …) must NOT live here:
 * aliases are indexed onto every product of that brand (§3.2), so series names in aliases
 * make ThinkPads match `Legion` and Inspirons match `XPS`. Series belong in `series` /
 * `device_name`; `mac` / `macbook` already come from SYNONYM_GROUPS (§3.5).
 */
export const DEFAULT_BRANDS = [
  { name: 'Apple', slug: 'apple', aliases: [] as string[] },
  { name: 'Dell', slug: 'dell', aliases: [] as string[] },
  { name: 'HP', slug: 'hp', aliases: ['hewlett packard'] },
  { name: 'Lenovo', slug: 'lenovo', aliases: [] as string[] },
  { name: 'Asus', slug: 'asus', aliases: [] as string[] },
  { name: 'Acer', slug: 'acer', aliases: [] as string[] },
  { name: 'Samsung', slug: 'samsung', aliases: [] as string[] },
];

// Series/device terms that older versions of DEFAULT_BRANDS inserted into `aliases`.
// Removed on seed so previously-seeded DBs are cleaned without touching custom admin aliases.
const LEGACY_DEFAULT_SERIES_ALIASES: Record<string, string[]> = {
  apple: ['mac', 'macbook', 'ipad', 'iphone'],
  dell: ['xps', 'inspiron', 'latitude', 'vostro'],
  hp: ['pavilion', 'envy', 'spectre', 'elitebook'],
  lenovo: ['thinkpad', 'ideapad', 'yoga', 'legion'],
  asus: ['zenbook', 'vivobook', 'rog', 'tuf'],
  acer: ['aspire', 'swift', 'predator', 'nitro'],
  samsung: ['galaxy', 'galaxy book', 'galaxy tab'],
};

export async function seedBrands() {
  for (const b of DEFAULT_BRANDS) {
    const legacy = LEGACY_DEFAULT_SERIES_ALIASES[b.slug] || [];
    if (legacy.length > 0) {
      await Brand.updateOne({ slug: b.slug }, { $pullAll: { aliases: legacy } });
    }
    await Brand.findOneAndUpdate(
      { slug: b.slug },
      {
        $setOnInsert: { name: b.name, slug: b.slug, status: 1 },
        $addToSet: { aliases: { $each: b.aliases } },
      },
      { upsert: true, returnDocument: 'after' },
    );
  }
  logger.info(`[SEED] Seeded ${DEFAULT_BRANDS.length} brands.`);
}

const isDirectRun =
  process.argv[1]?.endsWith('seed-brands.ts') || process.argv[1]?.endsWith('seed-brands.js');
if (isDirectRun) {
  mongoose
    .connect(config.mongoose.url)
    .then(() => seedBrands())
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error(err);
      process.exit(1);
    });
}
