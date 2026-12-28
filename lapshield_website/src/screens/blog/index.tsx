"use client";

import Link from "next/link";
import { useBlogList } from "@/hooks/use-blog";
import type { BlogPost } from "@/types";

export default function BlogListScreen({ initialPosts }: { initialPosts?: BlogPost[] }) {
  const { posts, loading, error, refetch } = useBlogList(initialPosts);

  return (
    <div className="pt-[calc(var(--header-h)+1.5rem)] pb-20">
      <div className="container-wide">
        <div className="max-w-3xl mx-auto text-center mb-12">
          <p className="section-label mb-3">Lapshield blog</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground">Blog</h1>
          <p className="mt-5 text-muted-foreground leading-7">Tips, guides, and updates about laptop screen protection.</p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="rounded-2xl border border-border bg-white overflow-hidden animate-pulse">
                <div className="aspect-[16/10] bg-muted" />
                <div className="p-6 space-y-3">
                  <div className="h-5 bg-muted rounded w-3/4" />
                  <div className="h-4 bg-muted rounded w-full" />
                  <div className="h-3 bg-muted rounded w-1/3 mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-border bg-muted/30 p-12 text-center">
            <p className="text-muted-foreground mb-5">{error}</p>
            <button
              type="button"
              onClick={refetch}
              className="inline-flex items-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-border bg-muted/30 p-12 text-center text-muted-foreground">
            No blog posts published yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
            {posts.map((post) => (
              <Link key={post.slug} href={`/blog/${post.slug}`} className="group rounded-2xl border border-border bg-white overflow-hidden hover:shadow-stripe-xl transition-shadow">
                <div className="relative aspect-[16/10] bg-muted">
                  <img src={post.image} alt={post.title} className="absolute inset-0 h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300" loading="lazy" />
                </div>
                <div className="p-6">
                  <h2 className="font-display text-xl font-semibold text-foreground group-hover:text-primary transition-colors">{post.title}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{post.description}</p>
                  <p className="mt-4 text-xs text-muted-foreground">{post.date} · {post.readTime}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
