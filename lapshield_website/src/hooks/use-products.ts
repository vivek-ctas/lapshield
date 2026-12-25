"use client";

import { useCallback, useEffect, useState } from 'react';
import { fetchProductBySlug, fetchProducts } from '@/services/products.service';
import type { Product } from '@/types';

export function useProductsList(initialProducts?: Product[]) {
  const [products, setProducts] = useState<Product[]>(initialProducts ?? []);
  const [loading, setLoading] = useState(!initialProducts);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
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

export function useProductDetail(slug: string, initialProduct?: Product | null) {
  const [product, setProduct] = useState<Product | null>(initialProduct ?? null);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([fetchProductBySlug(slug), fetchProducts()]).then(
      ([detailRes, listRes]) => {
        if (!active) return;
        if (detailRes.error && !detailRes.product) {
          setProduct(null);
          setError(detailRes.error);
        } else {
          setProduct(detailRes.product);
        }
        setAllProducts(listRes.products);
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [slug, reloadKey]);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);
  return { product, allProducts, loading, error, refetch };
}
