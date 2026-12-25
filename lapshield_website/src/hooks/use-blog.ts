"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBlogPostBySlug, fetchBlogPosts } from '@/services/blog.service';
import type { BlogPost } from '@/types';

export function useBlogList(initialPosts?: BlogPost[]) {
  const [posts, setPosts] = useState<BlogPost[]>(initialPosts ?? []);
  const [loading, setLoading] = useState(initialPosts === undefined);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const skipInitial = useRef(initialPosts !== undefined);

  useEffect(() => {
    if (skipInitial.current && reloadKey === 0) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchBlogPosts().then(({ posts: list, error: err }) => {
      if (!active) return;
      if (err) {
        setError(err);
      } else {
        setPosts(list);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);
  return { posts, loading, error, refetch };
}

export function useBlogPostDetail(slug: string, initialPost?: BlogPost | null) {
  const [post, setPost] = useState<BlogPost | null>(initialPost ?? null);
  const [loading, setLoading] = useState(initialPost === undefined);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const skipInitial = useRef(initialPost !== undefined);

  useEffect(() => {
    if (skipInitial.current && reloadKey === 0) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchBlogPostBySlug(slug).then(({ post: item, error: err }) => {
      if (!active) return;
      if (err && !item) {
        setPost(null);
        setError(err);
      } else {
        setPost(item);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [slug, reloadKey]);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);
  return { post, loading, error, refetch };
}
