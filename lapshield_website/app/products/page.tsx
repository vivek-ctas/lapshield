import type { Metadata } from "next";
import ProductsScreen from "@/screens/products";
import { fetchProducts } from "@/services/products.service";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildMetadata({
  title: "Laptop Screen Guards",
  description:
    "Browse millimeter-exact privacy, matte anti-glare, blue-light blocking, and clear HD laptop screen guards for 11-inch to 18-inch laptops.",
  path: "/products",
});

export default async function ProductsPage() {
  const { products } = await fetchProducts();
  return <ProductsScreen initialProducts={products} />;
}
