"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { searchProducts } from '@/services/products.service';
import type { SearchResponse } from '@/types';

const RECENT_KEY = 'lapshield_recent_searches';
const MAX_RECENT = 5;

export function useProductSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RECENT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setRecentSearches(parsed.slice(0, MAX_RECENT));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const recordSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        MAX_RECENT,
      );
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      abortRef.current?.abort();
      setResults(null);
      setLoading(false);
      setError(null);
      return;
    }

    const seq = ++requestSeqRef.current;
    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);

      searchProducts(trimmed, 8, controller.signal).then(({ data, error: err }) => {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        if (err) {
          setError(err);
          setResults(null);
        } else {
          setResults(data);
        }
        setLoading(false);
      });
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query]);

  return {
    query,
    setQuery,
    results,
    loading,
    error,
    recentSearches,
    recordSearch,
  };
}
