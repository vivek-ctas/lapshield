'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchProductBySlug, fetchProducts } from '@/services/products.service';
import type { Product } from '@/types';

export function useProductsList(initialProducts?: Product[]) {
  const [products, setProducts] = useState<Product[]>(initialProducts ?? []);
  const [loading, setLoading] = useState(!initialProducts || initialProducts.length === 0);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Sync fresh non-empty SSR props when server navigation provides them.
  useEffect(() => {
    if (initialProducts && initialProducts.length > 0) {
      setProducts(initialProducts);
      setError(null);
      setLoading(false);
    }
  }, [initialProducts]);

  useEffect(() => {
    // Only skip mount fetch when SSR already gave non-empty products; otherwise
    // (SSR error, undefined, or empty list) load on client so data/error/Retry stays correct.
    if (reloadKey === 0 && initialProducts && initialProducts.length > 0) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchProducts().then(({ products: list, error: err }) => {
      if (!active) return;
      if (err) {
        setError(err);
      } else {
        setProducts(list);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);
  return { products, loading, error, refetch };
}

export function useProductDetail(
  slug: string,
  initialProduct?: Product | null,
  initialSimilarProducts?: Product[],
) {
  const [product, setProduct] = useState<Product | null>(initialProduct ?? null);
  const [similarProducts, setSimilarProducts] = useState<Product[]>(initialSimilarProducts ?? []);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(initialProduct === undefined);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const skipInitial = useRef(initialProduct !== undefined);

  useEffect(() => {
    let active = true;
    const isInitial = skipInitial.current && reloadKey === 0;
    // When SSR provided the product, refresh related products in background
    // without flashing the main product skeleton.
    if (!isInitial) {
      setLoading(true);
      setError(null);
    }
    Promise.all([fetchProductBySlug(slug), fetchProducts()]).then(([detailRes, listRes]) => {
      if (!active) return;
      if (detailRes.error && !detailRes.product) {
        if (!isInitial) {
          setProduct(null);
          setSimilarProducts([]);
          setError(detailRes.error);
        }
      } else {
        setProduct(detailRes.product);
        setSimilarProducts(detailRes.similarProducts);
      }
      setAllProducts(listRes.products);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [slug, reloadKey]);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);
  return { product, similarProducts, allProducts, loading, error, refetch };
}
