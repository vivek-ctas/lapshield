import mongoose from 'mongoose';
import { Category, type ICategory } from '../models/category.model.js';
import { Product, type IProduct } from '../models/product.model.js';
import { Brand } from '../models/brand.model.js';
import { deriveIsPrivacy } from '../config/catalog-constants.js';
import { buildProductSearchFields } from './search-normalizer.js';

/**
 * Evaluates all active category rules for a single product and returns deduplicated
 * category ObjectIds (including ancestors up to the main category, plus category_overrides).
 */
export function computeProductCategoryIds(
  product: Pick<
    IProduct,
    'device_type' | 'brand' | 'product_type' | 'is_privacy' | 'category_overrides'
  >,
  categories: ICategory[],
): mongoose.Types.ObjectId[] {
  const byId = new Map<string, ICategory>();
  const childrenByParent = new Map<string, ICategory[]>();
  for (const cat of categories) {
    if (cat.status !== 1) continue;
    const idStr = String(cat._id);
    byId.set(idStr, cat);
    const parentKey = cat.parent_id ? String(cat.parent_id) : 'root';
    const arr = childrenByParent.get(parentKey) || [];
    arr.push(cat);
    childrenByParent.set(parentKey, arr);
  }

  const pDevice = (product.device_type || '').toLowerCase();
  const pBrand = (product.brand || '').trim().toLowerCase();
  const pPrivacy =
    typeof product.is_privacy === 'boolean'
      ? product.is_privacy
      : deriveIsPrivacy(product.product_type);

  const matchedIds = new Set<string>();

  const addWithAncestors = (catId: string) => {
    let curr: ICategory | undefined = byId.get(catId);
    let guard = 0;
    while (curr && guard < 5) {
      matchedIds.add(String(curr._id));
      curr = curr.parent_id ? byId.get(String(curr.parent_id)) : undefined;
      guard += 1;
    }
  };

  for (const cat of byId.values()) {
    const rule = cat.rule || {};
    const hasExplicitRule =
      Boolean(rule.device_type) ||
      Boolean(rule.brand) ||
      (rule.privacy !== null && rule.privacy !== undefined) ||
      Boolean(rule.other);

    // Main root category (level 0 with no restrictive rule) matches every product
    if (cat.level === 0 && !hasExplicitRule) {
      matchedIds.add(String(cat._id));
      continue;
    }

    if (rule.device_type && rule.device_type !== pDevice) continue;
    if (rule.privacy !== null && rule.privacy !== undefined && rule.privacy !== pPrivacy) continue;

    if (rule.other) {
      // Matches when product has same device_type (if set) and its brand isn't matched by any sibling rule
      if (!pDevice) continue;
      const parentKey = cat.parent_id ? String(cat.parent_id) : 'root';
      const siblings = childrenByParent.get(parentKey) || [];
      const siblingBrands = new Set(
        siblings
          .filter((s) => String(s._id) !== String(cat._id) && s.rule?.brand)
          .map((s) => String(s.rule.brand).trim().toLowerCase()),
      );
      if (pBrand && siblingBrands.has(pBrand)) continue;
      addWithAncestors(String(cat._id));
      continue;
    }

    if (rule.brand) {
      if (!pBrand || pBrand !== rule.brand.trim().toLowerCase()) continue;
    }

    if (hasExplicitRule) {
      addWithAncestors(String(cat._id));
    }
  }

  for (const overrideId of product.category_overrides || []) {
    const key = String(overrideId);
    if (byId.has(key)) addWithAncestors(key);
  }

  return Array.from(matchedIds).map((id) => new mongoose.Types.ObjectId(id));
}

export async function recomputeAllProductCategoriesAndSearch(): Promise<number> {
  const [categories, brands, products] = await Promise.all([
    Category.find({ status: 1 }).lean(),
    Brand.find({ status: 1 }).lean(),
    Product.find({ status: { $ne: 2 } }),
  ]);

  const brandAliasMap = new Map<string, string[]>();
  for (const b of brands) {
    brandAliasMap.set(b.name.toLowerCase(), b.aliases || []);
  }

  let updated = 0;
  for (const prod of products) {
    prod.is_privacy = deriveIsPrivacy(prod.product_type);
    prod.category_ids = computeProductCategoryIds(prod, categories as ICategory[]);
    const aliases = prod.brand ? brandAliasMap.get(prod.brand.toLowerCase()) || [] : [];
    const { search_text, search_tokens } = buildProductSearchFields(prod, aliases);
    prod.search_text = search_text;
    prod.search_tokens = search_tokens;
    await prod.save();
    updated += 1;
  }
  return updated;
}
