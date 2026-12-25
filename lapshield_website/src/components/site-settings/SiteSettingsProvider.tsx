"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  buildWhatsAppLink,
  EMPTY_BRAND,
  EMPTY_SECTIONS,
  EMPTY_SHIPPING,
  fetchSiteBootstrap,
  WHATSAPP_DEFAULT_MESSAGE,
} from '@/services/site.service';
import type { ShippingRule, SiteBootstrapData, SiteBrand, SiteSections } from '@/types';

interface SiteSettingsContextValue {
  brand: SiteBrand;
  shipping: ShippingRule;
  sections: SiteSections;
  isLoading: boolean;
  isLive: boolean;
  error: string | null;
  refetch: () => void;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  brand: EMPTY_BRAND,
  shipping: EMPTY_SHIPPING,
  sections: EMPTY_SECTIONS,
  isLoading: true,
  isLive: false,
  error: null,
  refetch: () => {},
});

export function SiteSettingsProvider({
  children,
  initialData,
}: {
  children: React.ReactNode;
  initialData?: SiteBootstrapData | null;
}) {
  const [state, setState] = useState<Omit<SiteSettingsContextValue, 'refetch'>>({
    brand: initialData?.brand ?? EMPTY_BRAND,
    shipping: initialData?.shipping ?? EMPTY_SHIPPING,
    sections: initialData?.sections ?? EMPTY_SECTIONS,
    isLoading: !initialData,
    isLive: Boolean(initialData),
    error: null,
  });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    if (reloadKey === 0 && initialData) return;

    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    fetchSiteBootstrap().then(({ data, error }) => {
      if (!active) return;
      if (data) {
        setState({
          brand: data.brand,
          shipping: data.shipping,
          sections: data.sections,
          isLoading: false,
          isLive: true,
          error: null,
        });
      } else {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: error || 'Failed to load site data',
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [reloadKey, initialData]);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);

  const value = useMemo<SiteSettingsContextValue>(
    () => ({ ...state, refetch }),
    [state, refetch],
  );

  return (
    <SiteSettingsContext.Provider value={value}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}

export function useBrand() {
  return useContext(SiteSettingsContext).brand;
}

export function useSections() {
  return useContext(SiteSettingsContext).sections;
}

export function useShipping() {
  return useContext(SiteSettingsContext).shipping;
}

export function useWhatsAppUrl() {
  const brand = useBrand();
  return (message = WHATSAPP_DEFAULT_MESSAGE) =>
    buildWhatsAppLink(brand.whatsappNumber, message);
}
