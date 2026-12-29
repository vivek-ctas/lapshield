"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";

export interface FaqItem {
  q: string;
  a: string;
}

interface FaqSectionProps {
  items: FaqItem[];
  subtitle?: string;
  embedded?: boolean;
}

/**
 * Shared 12-column FAQ accordion with sticky help card and numbered question cards.
 */
export default function FaqSection({
  items,
  subtitle = "Everything you need to know about laptop model fitment, privacy filters, installation, and Pan-India delivery.",
  embedded = false,
}: FaqSectionProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const inner = (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
      <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-5">
        <div>
          <p className="section-label mb-3">Common Questions</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
            Frequently Asked <span className="text-primary">Questions</span>
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">{subtitle}</p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-5 space-y-3 shadow-sm">
          <p className="text-sm font-bold text-foreground">Still unsure about your laptop size?</p>
          <p className="text-xs leading-6 text-muted-foreground">
            Share your laptop model number or screen dimensions and our team will confirm the exact guard before you order.
          </p>
          <Link
            href="/contact"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            Ask our sizing team <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      <div className="lg:col-span-8 space-y-3.5">
        {items.map((item, idx) => {
          const isOpen = openFaq === idx;
          return (
            <div
              key={item.q}
              className={`rounded-2xl border bg-white transition-all duration-200 ${
                isOpen
                  ? "border-primary/40 shadow-md ring-1 ring-primary/10"
                  : "border-border hover:border-primary/25"
              }`}
            >
              <button
                type="button"
                onClick={() => setOpenFaq(isOpen ? null : idx)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 text-left"
              >
                <span className="flex items-center gap-3.5">
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isOpen ? "bg-primary text-white" : "bg-slate-100 text-muted-foreground"
                    }`}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-foreground">{item.q}</span>
                </span>
                <ChevronDown
                  size={18}
                  className={`shrink-0 transition-transform duration-200 ${
                    isOpen ? "rotate-180 text-primary" : "text-muted-foreground"
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-5 sm:px-6 sm:pb-6 pl-[3.75rem] sm:pl-[4.25rem]">
                  <p className="text-sm leading-7 text-muted-foreground">{item.a}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  if (embedded) {
    return (
      <section className="rounded-3xl bg-muted/40 border border-border/70 p-6 sm:p-8 lg:p-10">
        {inner}
      </section>
    );
  }

  return (
    <section className="py-20 bg-muted/40 border-y border-border/60">
      <div className="container-wide">{inner}</div>
    </section>
  );
}
