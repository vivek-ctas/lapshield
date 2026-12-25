"use client";

import type { ReactNode } from "react";
import { CartProvider } from "@/cart";
import { SiteSettingsProvider } from "@/components/site-settings/SiteSettingsProvider";
import type { SiteBootstrapData } from "@/types";

export default function Providers({
  children,
  initialSiteData,
}: {
  children: ReactNode;
  initialSiteData?: SiteBootstrapData | null;
}) {
  return (
    <SiteSettingsProvider initialData={initialSiteData}>
      <CartProvider>{children}</CartProvider>
    </SiteSettingsProvider>
  );
}
