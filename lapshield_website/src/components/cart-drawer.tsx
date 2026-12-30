'use client';

import Link from 'next/link';
import { X, Minus, Plus, Trash2, ShoppingBag } from 'lucide-react';
import { useCart } from '@/cart';

export default function CartDrawer() {
  const { items, cartOpen, closeCart, updateQty, removeFromCart } = useCart();
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 bg-black/40" onClick={closeCart} />
      <aside className="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl border-l border-border flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <ShoppingBag size={18} className="text-primary" />
            <h2 className="font-display text-lg font-semibold text-foreground">Your bag</h2>
          </div>
          <button
            onClick={closeCart}
            className="p-2 rounded-full hover:bg-muted text-muted-foreground"
            aria-label="Close cart"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-muted-foreground">Your bag is empty.</p>
              <Link
                href="/products"
                onClick={closeCart}
                className="inline-block mt-4 text-sm font-semibold text-primary hover:underline"
              >
                Browse products
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex gap-4 border border-border rounded-xl p-3">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted flex items-center justify-center">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="absolute inset-0 h-full w-full object-contain p-1"
                      loading="lazy"
                    />
                  ) : (
                    <ShoppingBag size={20} className="text-muted-foreground/40" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground line-clamp-2">{item.name}</p>
                  <p className="mt-1 text-sm font-semibold text-primary">
                    ₹{item.price.toFixed(2)}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center border border-border rounded-full">
                      <button
                        onClick={() => updateQty(item.id, -1)}
                        className="p-1.5 hover:text-primary"
                        aria-label="Decrease quantity"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-8 text-center text-sm">{item.qty}</span>
                      <button
                        onClick={() => updateQty(item.id, 1)}
                        className="p-1.5 hover:text-primary"
                        aria-label="Increase quantity"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="p-2 text-muted-foreground hover:text-destructive"
                      aria-label="Remove item"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-border p-5 space-y-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-semibold text-foreground">₹{subtotal.toFixed(2)}</span>
          </div>
          <Link
            href="/checkout"
            onClick={closeCart}
            className={`block w-full text-center rounded-full px-5 py-3 text-sm font-semibold transition-colors ${
              items.length === 0
                ? 'bg-muted text-muted-foreground pointer-events-none'
                : 'bg-primary text-white hover:bg-primary/90'
            }`}
          >
            Proceed to checkout
          </Link>
        </div>
      </aside>
    </div>
  );
}
