'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { useBlogPostDetail } from '@/hooks/use-blog';
import { PageSection } from '@/components/ui/section';
import type { BlogPost } from '@/types';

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
      <div className="pt-[calc(var(--header-h)+1.5rem)] pb-16 container-wide max-w-4xl animate-pulse">
        <div className="h-4 w-28 bg-muted rounded mb-6" />
        <div className="h-10 w-3/4 bg-muted rounded" />
        <div className="h-5 w-1/2 bg-muted rounded mt-4" />
        <div className="aspect-[16/9] rounded-3xl bg-muted mt-6" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="pt-[calc(var(--header-h)+2rem)] pb-16 container-wide text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">Unable to load post</h1>
        <p className="mt-3 text-muted-foreground">{error}</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={refetch}
            className="inline-flex rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
          >
            Retry
          </button>
          <Link
            href="/blog"
            className="inline-flex rounded-full border border-border px-6 py-2.5 text-sm font-semibold text-foreground"
          >
            Back to blog
          </Link>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="pt-[calc(var(--header-h)+2rem)] pb-16 container-wide text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">Post not found</h1>
        <Link
          href="/blog"
          className="inline-flex mt-6 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
        >
          Back to blog
        </Link>
      </div>
    );
  }

  return (
    <div className="pt-[calc(var(--header-h)+1rem)]">
      <PageSection tone="white" compact>
        <div className="max-w-4xl mx-auto">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-primary hover:underline mb-4"
          >
            <ArrowLeft size={15} /> Back to blog
          </Link>

          <div className="rounded-3xl bg-[#0B172A] px-6 py-6 lg:px-8 lg:py-7 text-white shadow-stripe-lg">
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-blue-300 mb-2">
              <span className="uppercase tracking-[0.14em]">Blog</span>
              <span>·</span>
              <span>{post.date}</span>
              {post.readTime && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} /> {post.readTime}
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight">
              {post.title}
            </h1>
            {post.description && (
              <p className="mt-2.5 text-sm sm:text-base text-slate-300 leading-6">
                {post.description}
              </p>
            )}
          </div>
        </div>
      </PageSection>

      <PageSection tone="tint" compact>
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="relative aspect-[16/9] overflow-hidden rounded-3xl border border-border bg-white shadow-sm">
            <img
              src={post.image}
              alt={post.title}
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>

          <div className="rounded-2xl border border-border bg-white p-6 sm:p-8 text-sm sm:text-base text-foreground/85 leading-7 sm:leading-8 shadow-sm whitespace-pre-line">
            {post.content}
          </div>

          <div className="rounded-2xl border border-border bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div>
              <p className="font-display text-sm font-bold text-foreground">
                Looking for an exact-fit laptop screen guard?
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Browse privacy, matte anti-glare, and blue-light filters by device model.
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 self-start sm:self-center shrink-0 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-white hover:bg-primary/90 transition-colors"
            >
              Shop Screen Guards <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </PageSection>
    </div>
  );
}
