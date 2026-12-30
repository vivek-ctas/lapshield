import HomeScreen from '@/screens/home';
import { fetchCategoryTree } from '@/services/categories.service';
import { fetchPublicDevices } from '@/services/devices.service';
import { fetchProducts } from '@/services/products.service';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [productsRes, categoriesRes, devicesRes] = await Promise.all([
    fetchProducts(),
    fetchCategoryTree(false),
    fetchPublicDevices(),
  ]);

  return (
    <HomeScreen
      initialProducts={productsRes.error ? undefined : productsRes.products}
      initialCategories={categoriesRes.error ? undefined : categoriesRes.categories}
      initialDevices={devicesRes.error ? undefined : devicesRes.devices}
    />
  );
}
