import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { fetchBlogPostBySlug } from "@/services/blog.service";
import { fetchProductBySlug } from "@/services/products.service";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { post } = await fetchBlogPostBySlug(slug);
  if (post) {
    return buildMetadata({
      title: post.title,
      description: post.description || "Lapshield blog post.",
      path: `/blog/${post.slug}`,
      ogImage: post.image || undefined,
      type: "article",
    });
  }
  const { product } = await fetchProductBySlug(slug);
  if (product) {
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
  return buildMetadata({
    title: "Page Not Found",
    description: "The requested page could not be found.",
    path: `/${slug}`,
    noIndex: true,
  });
}

export default async function RootSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  // Prefer canonical routes for SEO; keep root-slug URLs working.
  const { product } = await fetchProductBySlug(slug);
  if (product) redirect(`/products/${product.slug}`);

  const { post } = await fetchBlogPostBySlug(slug);
  if (post) redirect(`/blog/${post.slug}`);

  notFound();
}
