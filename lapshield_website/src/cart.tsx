'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export type CartItem = {
  id: number | string;
  slug: string;
  name: string;
  price: number;
  image: string;
  qty: number;
  size?: string;
  type?: string;
};

type CartContextValue = {
  items: CartItem[];
  cartCount: number;
  cartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addToCart: (product: Omit<CartItem, 'qty'>, qty?: number) => void;
  updateQty: (id: number | string, delta: number) => void;
  removeFromCart: (id: number | string) => void;
  clearCart: () => void;
  toast: string;
  showToast: (msg: string) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    const w = window as unknown as { __lapshieldToast?: number };
    if (w.__lapshieldToast) {
      window.clearTimeout(w.__lapshieldToast);
    }
    w.__lapshieldToast = window.setTimeout(() => setToast(''), 2800);
  }, []);

  const addToCart = useCallback(
    (product: Omit<CartItem, 'qty'>, qty = 1) => {
      const addCount = Math.max(1, qty);
      setItems((prev) => {
        const existing = prev.find((i) => i.id === product.id);
        if (existing)
          return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + addCount } : i));
        return [...prev, { ...product, qty: addCount }];
      });
      showToast(`${product.name} added to bag`);
    },
    [showToast],
  );

  const updateQty = useCallback((id: number | string, delta: number) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0),
    );
  }, []);

  const removeFromCart = useCallback((id: number | string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({
      items,
      cartCount: items.reduce((sum, i) => sum + i.qty, 0),
      cartOpen,
      openCart: () => setCartOpen(true),
      closeCart: () => setCartOpen(false),
      addToCart,
      updateQty,
      removeFromCart,
      clearCart,
      toast,
      showToast,
    }),
    [items, cartOpen, addToCart, updateQty, removeFromCart, clearCart, toast, showToast],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
