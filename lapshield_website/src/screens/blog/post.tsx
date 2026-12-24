import { Link } from "react-router-dom";

import { ArrowLeft } from "lucide-react";
import { useBlog } from "@/data/site-data";

export default function BlogPostScreen({ slug }: { slug: string }) {
  const BLOG_ENTRIES = useBlog();
  const post = BLOG_ENTRIES.find((p) => p.slug === slug);
  if (!post) {
    return (
      <div className="pt-32 pb-20 container-wide text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">Post not found</h1>
        <Link to="/blog" className="inline-flex mt-6 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white">Back to blog</Link>
      </div>
    );
  }

  return (
    <div className="pt-28 pb-20">
      <div className="container-wide max-w-4xl">
        <Link to="/blog" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline mb-8">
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
