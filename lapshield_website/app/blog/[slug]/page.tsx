import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogPostScreen from "@/screens/blog/post";
import { fetchBlogPostBySlug } from "@/services/blog.service";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { post } = await fetchBlogPostBySlug(slug);
  if (!post) {
    return buildMetadata({
      title: "Post Not Found",
      description: "The requested blog post could not be found.",
      path: `/blog/${slug}`,
      noIndex: true,
    });
  }
  return buildMetadata({
    title: post.title,
    description: post.description || "Lapshield blog post.",
    path: `/blog/${post.slug}`,
    ogImage: post.image || undefined,
    type: "article",
  });
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { post } = await fetchBlogPostBySlug(slug);
  if (!post) notFound();
  return <BlogPostScreen slug={slug} initialPost={post} />;
}
