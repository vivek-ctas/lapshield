'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { useBlogList } from '@/hooks/use-blog';
import { PageSection } from '@/components/ui/section';
import type { BlogPost } from '@/types';

export default function BlogListScreen({ initialPosts }: { initialPosts?: BlogPost[] }) {
  const { posts, loading, error, refetch } = useBlogList(initialPosts);

  return (
    <div className="pt-[calc(var(--header-h)+1rem)]">
      {/* Compact Navy Blog Header */}
      <PageSection tone="white" compact>
        <div className="rounded-3xl bg-[#0B172A] px-6 py-6 lg:px-8 lg:py-7 text-white shadow-stripe-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-300 mb-1.5">
              Lapshield blog
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
              Blog &amp; <span className="text-blue-400">Buying Guides</span>
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Tips, guides, and updates about laptop screen protection.
            </p>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 self-start sm:self-center shrink-0 rounded-full bg-primary px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
          >
            Browse Screen Guards <ArrowRight size={14} />
          </Link>
        </div>
      </PageSection>

      {/* Blog Grid */}
      <PageSection tone="tint" compact>
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-white overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-muted" />
                <div className="p-5 space-y-3">
                  <div className="h-5 bg-muted rounded w-3/4" />
                  <div className="h-4 bg-muted rounded w-full" />
                  <div className="h-3 bg-muted rounded w-1/3 mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-border bg-white p-10 text-center">
            <p className="text-sm text-muted-foreground mb-4">{error}</p>
            <button
              type="button"
              onClick={refetch}
              className="inline-flex items-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-border bg-white p-10 text-center">
            <BookOpen size={24} className="mx-auto mb-2 text-primary" />
            <p className="text-sm font-semibold text-foreground">No blog posts published yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {posts.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="group rounded-2xl border border-border bg-white overflow-hidden shadow-sm hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-stripe-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                    <img
                      src={post.image}
                      alt={post.title}
                      className="absolute inset-0 h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-5 pb-3">
                    <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground mb-2">
                      <span>{post.date}</span>
                      {post.readTime && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-primary font-semibold">
                            <Clock size={11} /> {post.readTime}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                      {post.title}
                    </h2>
                    <p className="mt-2 text-xs sm:text-sm text-muted-foreground line-clamp-2">
                      {post.description}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-4 pt-2 flex items-center gap-1 text-xs font-semibold text-primary">
                  Read article{' '}
                  <ArrowRight
                    size={13}
                    className="group-hover:translate-x-0.5 transition-transform"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </PageSection>
    </div>
  );
}
