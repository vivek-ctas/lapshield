import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductDetailScreen from "@/screens/product-detail";
import { fetchProductBySlug } from "@/services/products.service";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await fetchProductBySlug(slug);
  if (!product) {
    return buildMetadata({
      title: "Product Not Found",
      description: "The requested Lapshield product could not be found.",
      path: `/products/${slug}`,
      noIndex: true,
    });
  }
  return buildMetadata({
    title: product.name,
    description:
      product.subtitle ||
      product.description ||
      `${product.name} — millimeter-exact laptop screen guard from Lapshield.`,
    path: `/products/${product.slug}`,
    ogImage: product.image || undefined,
  });
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { product } = await fetchProductBySlug(slug);
  if (!product) notFound();
  return <ProductDetailScreen slug={slug} initialProduct={product} />;
}
