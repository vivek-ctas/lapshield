import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { fetchWithTimeout, resolveImageUrl } from '@/lib/api';

const WHATSAPP_DEFAULT_MESSAGE =
  'Hello! Welcome to Lapshield. I would like help choosing a screen guard / bulk or custom cut inquiry.';

export type Product = {
  id: number | string;
  slug: string;
  name: string;
  subtitle?: string;
  ribbon?: string;
  price: number;
  image: string;
  fullHtml?: string;
  size: string;
  type?: string;
  description?: string;
};

export type Review = {
  id: number | string;
  quote: string;
  author: string;
  role: string;
  rating: number;
};

export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  date: string;
  readTime: string;
  image: string;
  content: string;
};

export type GalleryItem = {
  id: string;
  title: string;
  image: string;
};

export type PillarItem = {
  id: string;
  title: string;
  desc: string;
};

export type InstallStepItem = {
  num: string;
  title: string;
  desc: string;
};

export type StatItem = {
  value: string;
  label: string;
};

export interface ShippingRule {
  free_shipping_min_items: number;
  shipping_fee: number;
  method_label: string;
}

export interface SiteSections {
  home_gallery: GalleryItem[];
  pillars: PillarItem[];
  install_steps: InstallStepItem[];
  reviews: Review[];
  stats: StatItem[];
}

export interface SiteBrand {
  name: string;
  tagline: string;
  email: string;
  phoneDisplay: string;
  phoneHref: string;
  whatsappNumber: string;
  website: string;
  address: string;
  logoUrl: string;
  heroImage: string;
  privacyImage: string;
  blueLightImage: string;
  clearImage: string;
  socialLinks: Array<{ name: string; href: string }>;
}

interface SiteDataContextValue {
  products: Product[];
  blog: BlogPost[];
  brand: SiteBrand;
  shipping: ShippingRule;
  sections: SiteSections;
  isLoading: boolean;
  isLive: boolean;
  error: string | null;
  refetch: () => void;
}

const EMPTY_SHIPPING: ShippingRule = {
  free_shipping_min_items: 0,
  shipping_fee: 0,
  method_label: '',
};

const EMPTY_BRAND: SiteBrand = {
  name: 'Lapshield',
  tagline: '',
  email: '',
  phoneDisplay: '',
  phoneHref: '',
  whatsappNumber: '',
  website: '',
  address: '',
  logoUrl: '',
  heroImage: '',
  privacyImage: '',
  blueLightImage: '',
  clearImage: '',
  socialLinks: [],
};

const EMPTY_SECTIONS: SiteSections = {
  home_gallery: [],
  pillars: [],
  install_steps: [],
  reviews: [],
  stats: [],
};

export function mapApiProduct(p: any, idx = 0): Product {
  return {
    ...p,
    id: p.id || p._id || idx + 1,
    image: resolveImageUrl(p.image),
  };
}

export function mapApiBlogPost(post: any): BlogPost {
  return {
    ...post,
    image: resolveImageUrl(post.image),
  };
}

function mapBootstrapToState(payload: any): Omit<SiteDataContextValue, 'isLive' | 'isLoading' | 'error' | 'refetch'> | null {
  if (!payload) return null;
  const b = payload.brand || {};
  const brand: SiteBrand = {
    name: b.name || EMPTY_BRAND.name,
    tagline: b.tagline || '',
    email: b.email || '',
    phoneDisplay: b.phone_display || '',
    phoneHref: b.phone_href || '',
    whatsappNumber: b.whatsapp_number || '',
    website: b.website || '',
    address: b.address || '',
    logoUrl: resolveImageUrl(b.logo_url),
    heroImage: resolveImageUrl(b.hero_image),
    privacyImage: resolveImageUrl(b.privacy_image),
    blueLightImage: resolveImageUrl(b.blue_light_image),
    clearImage: resolveImageUrl(b.clear_image),
    socialLinks: Array.isArray(b.social_links) ? b.social_links : [],
  };

  const s = payload.shipping || {};
  const shipping: ShippingRule = {
    free_shipping_min_items: Number(s.free_shipping_min_items) || 0,
    shipping_fee: s.shipping_fee !== undefined ? Number(s.shipping_fee) : 0,
    method_label: s.method_label || '',
  };

  const sec = payload.sections || {};
  const sections: SiteSections = {
    home_gallery: Array.isArray(sec.home_gallery)
      ? sec.home_gallery.map((item: any) => ({ ...item, image: resolveImageUrl(item.image) }))
      : [],
    pillars: Array.isArray(sec.pillars) ? sec.pillars : [],
    install_steps: Array.isArray(sec.install_steps) ? sec.install_steps : [],
    reviews: Array.isArray(sec.reviews) ? sec.reviews : [],
    stats: Array.isArray(sec.stats) ? sec.stats : [],
  };

  const products: Product[] = Array.isArray(payload.products)
    ? payload.products.map((p: any, idx: number) => mapApiProduct(p, idx))
    : [];

  const blog: BlogPost[] = Array.isArray(payload.blog)
    ? payload.blog.map((post: any) => mapApiBlogPost(post))
    : [];

  return { products, blog, brand, shipping, sections };
}

const SiteDataContext = createContext<SiteDataContextValue>({
  products: [],
  blog: [],
  brand: EMPTY_BRAND,
  shipping: EMPTY_SHIPPING,
  sections: EMPTY_SECTIONS,
  isLoading: true,
  isLive: false,
  error: null,
  refetch: () => {},
});

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Omit<SiteDataContextValue, 'refetch'>>({
    products: [],
    blog: [],
    brand: EMPTY_BRAND,
    shipping: EMPTY_SHIPPING,
    sections: EMPTY_SECTIONS,
    isLoading: true,
    isLive: false,
    error: null,
  });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    fetchWithTimeout<{ data: any }>('/public/bootstrap', { cache: 'no-store' }, 12000)
      .then((res) => {
        if (!active || !res?.data) return;
        const mapped = mapBootstrapToState(res.data);
        if (mapped) {
          setState({ ...mapped, isLoading: false, isLive: true, error: null });
        } else {
          setState((prev) => ({ ...prev, isLoading: false, error: 'Invalid server response' }));
        }
      })
      .catch((err) => {
        if (active) {
          setState((prev) => ({
            ...prev,
            isLoading: false,
            error: err instanceof Error ? err.message : 'Failed to load site data',
          }));
        }
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const value = useMemo<SiteDataContextValue>(
    () => ({
      ...state,
      refetch: () => setReloadKey((k) => k + 1),
    }),
    [state]
  );
  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>;
}

export function useSiteData() {
  return useContext(SiteDataContext);
}

export function useProducts() {
  return useContext(SiteDataContext).products;
}

export function useBlog() {
  return useContext(SiteDataContext).blog;
}

export function useBrand() {
  return useContext(SiteDataContext).brand;
}

export function useSections() {
  return useContext(SiteDataContext).sections;
}

export function useShipping() {
  return useContext(SiteDataContext).shipping;
}

export function useWhatsAppUrl() {
  const brand = useBrand();
  return (message = WHATSAPP_DEFAULT_MESSAGE) =>
    `https://wa.me/${brand.whatsappNumber}?text=${encodeURIComponent(message)}`;
}
