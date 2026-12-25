"use client";

import { CheckCircle2 } from "lucide-react";
import { useCart } from "@/cart";

export default function Toast() {
  const { toast } = useCart();
  if (!toast) return null;
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[80] inline-flex items-center gap-2 rounded-full bg-foreground text-white px-5 py-3 text-sm shadow-stripe-xl">
      <CheckCircle2 size={16} className="text-green-400" />
      {toast}
    </div>
  );
}
