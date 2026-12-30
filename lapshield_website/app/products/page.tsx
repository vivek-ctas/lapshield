import type { Metadata } from 'next';
import ProductsScreen from '@/screens/products';
import { fetchCatalog } from '@/services/products.service';
import { fetchCategoryTree } from '@/services/categories.service';
import { buildMetadata } from '@/lib/seo';
import type { CatalogParams } from '@/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildMetadata({
  title: 'Laptop Screen Guards',
  description:
    'Browse millimeter-exact privacy, matte anti-glare, blue-light blocking, and clear HD screen guards for 11-inch to 18-inch laptops.',
  path: '/products',
});

function firstStr(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

function csvList(val: string | string[] | undefined): string[] | undefined {
  const s = firstStr(val);
  if (!s) return undefined;
  const arr = s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  return arr.length ? arr : undefined;
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params: CatalogParams = {
    q: firstStr(sp.q),
    category: firstStr(sp.category),
    brand: csvList(sp.brand),
    device: csvList(sp.device),
    model_number: csvList(sp.model_number),
    series: csvList(sp.series),
    size: csvList(sp.size),
    year: csvList(sp.year),
    aspect_ratio: csvList(sp.aspect_ratio),
    type: csvList(sp.type),
    finish: csvList(sp.finish),
    privacy: firstStr(sp.privacy),
    availability:
      firstStr(sp.availability) === 'in_stock' || firstStr(sp.availability) === 'out_of_stock'
        ? (firstStr(sp.availability) as 'in_stock' | 'out_of_stock')
        : undefined,
    device_type: csvList(sp.device_type),
    min_price: firstStr(sp.min_price),
    max_price: firstStr(sp.max_price),
    sort: firstStr(sp.sort) || (firstStr(sp.q) ? 'relevance' : 'default'),
    page: Number(firstStr(sp.page)) || 1,
    limit: 12,
  };

  const [{ catalog, error }, { categories }] = await Promise.all([
    fetchCatalog(params),
    fetchCategoryTree(),
  ]);

  return (
    <ProductsScreen
      initialCatalog={catalog}
      initialCategories={categories}
      initialParams={params}
      initialError={error}
    />
  );
}
