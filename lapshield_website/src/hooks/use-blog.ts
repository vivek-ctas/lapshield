'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBlogPostBySlug, fetchBlogPosts } from '@/services/blog.service';
import type { BlogPost } from '@/types';

export function useBlogList(initialPosts?: BlogPost[]) {
  const [posts, setPosts] = useState<BlogPost[]>(initialPosts ?? []);
  const [loading, setLoading] = useState(!initialPosts || initialPosts.length === 0);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Sync fresh non-empty SSR props when server navigation provides them.
  useEffect(() => {
    if (initialPosts && initialPosts.length > 0) {
      setPosts(initialPosts);
      setError(null);
      setLoading(false);
    }
  }, [initialPosts]);

  useEffect(() => {
    // Skip mount fetch only when SSR returned non-empty posts; empty/error SSR falls
    // back to client fetch (and Retry) instead of a false empty state.
    if (reloadKey === 0 && initialPosts && initialPosts.length > 0) return;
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
