import HomeScreen from "@/screens/home";
import { fetchProducts } from "@/services/products.service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { products } = await fetchProducts();
  return <HomeScreen initialProducts={products} />;
}
