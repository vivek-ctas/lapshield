import { Link } from "react-router-dom";

import { useBlog } from "@/data/site-data";

export default function BlogListScreen() {
  const BLOG_ENTRIES = useBlog();
  return (
    <div className="pt-28 pb-20">
      <div className="container-wide">
        <div className="max-w-3xl mx-auto text-center mb-12">
          <p className="section-label mb-3">Lapshield blog</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground">Blog</h1>
          <p className="mt-5 text-muted-foreground leading-7">Tips, guides, and updates about laptop screen protection.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
          {BLOG_ENTRIES.map((post) => (
            <Link key={post.slug} to={`/blog/${post.slug}`} className="group rounded-2xl border border-border bg-white overflow-hidden hover:shadow-stripe-xl transition-shadow">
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
      </div>
    </div>
  );
}
