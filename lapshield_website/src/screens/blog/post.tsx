"use client";

import Link from "next/link";

import { ArrowLeft } from "lucide-react";
import { useBlogPostDetail } from "@/hooks/use-blog";
import type { BlogPost } from "@/types";

export default function BlogPostScreen({
  slug,
  initialPost,
}: {
  slug: string;
  initialPost?: BlogPost | null;
}) {
  const { post, loading, error, refetch } = useBlogPostDetail(slug, initialPost);

  if (loading) {
    return (
      <div className="pt-[calc(var(--header-h)+1.5rem)] pb-20 container-wide max-w-4xl animate-pulse">
        <div className="h-4 w-28 bg-muted rounded mb-8" />
        <div className="h-10 w-3/4 bg-muted rounded" />
        <div className="h-5 w-1/2 bg-muted rounded mt-4" />
        <div className="aspect-[16/9] rounded-3xl bg-muted mt-8" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="pt-[calc(var(--header-h)+2rem)] pb-20 container-wide text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">Unable to load post</h1>
        <p className="mt-3 text-muted-foreground">{error}</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={refetch}
            className="inline-flex rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white"
          >
            Retry
          </button>
          <Link href="/blog" className="inline-flex rounded-full border border-border px-6 py-3 text-sm font-semibold text-foreground">
            Back to blog
          </Link>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="pt-[calc(var(--header-h)+2rem)] pb-20 container-wide text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">Post not found</h1>
        <Link href="/blog" className="inline-flex mt-6 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white">Back to blog</Link>
      </div>
    );
  }

  return (
    <div className="pt-[calc(var(--header-h)+1.5rem)] pb-20">
      <div className="container-wide max-w-4xl">
        <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline mb-8">
          <ArrowLeft size={16} /> Back to blog
        </Link>
        <p className="section-label mb-3">Blog</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground">{post.title}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{post.description}</p>
        <p className="mt-3 text-sm text-muted-foreground">{post.date} · {post.readTime}</p>
        <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-3xl border border-border bg-muted">
          <img src={post.image} alt={post.title} className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <div className="mt-8 rounded-2xl border border-border bg-white p-8 text-muted-foreground leading-8">
          {post.content}
        </div>
      </div>
    </div>
  );
}
