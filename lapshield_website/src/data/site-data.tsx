import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  BRAND as STATIC_BRAND,
  HOME_GALLERY as STATIC_HOME_GALLERY,
  INSTALL_STEPS as STATIC_INSTALL_STEPS,
  PILLARS as STATIC_PILLARS,
  PRODUCTS as STATIC_PRODUCTS,
  REVIEWS as STATIC_REVIEWS,
  STATS as STATIC_STATS,
  WHATSAPP_DEFAULT_MESSAGE,
  type Product,
  type Review,
} from './catalog';
import { BLOG_ENTRIES as STATIC_BLOG } from './blog';

export type BlogPost = (typeof STATIC_BLOG)[number];
import { fetchWithTimeout, resolveImageUrl } from '@/lib/api';

const CACHE_KEY = 'lapshield_site_bootstrap_v1';

export interface ShippingRule {
  free_shipping_min_items: number;
  shipping_fee: number;
  method_label: string;
}

export interface SiteSections {
  home_gallery: typeof STATIC_HOME_GALLERY;
  pillars: typeof STATIC_PILLARS;
  install_steps: typeof STATIC_INSTALL_STEPS;
  reviews: Review[];
  stats: typeof STATIC_STATS;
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
  isLive: boolean;
}

const DEFAULT_SHIPPING: ShippingRule = {
  free_shipping_min_items: 3,
  shipping_fee: 80,
  method_label: 'Standard Shipping By Delhivery / Amazon / Shiprocket',
};

const DEFAULT_BRAND: SiteBrand = {
  ...STATIC_BRAND,
  address: 'Hyderabad, Telangana, India',
  socialLinks: [
    { name: 'Facebook', href: 'https://www.facebook.com/' },
    { name: 'Instagram', href: 'https://www.instagram.com/' },
    { name: 'LinkedIn', href: 'https://www.linkedin.com/' },
    { name: 'X', href: 'https://www.twitter.com/' },
  ],
};

const DEFAULT_SECTIONS: SiteSections = {
  home_gallery: STATIC_HOME_GALLERY,
  pillars: STATIC_PILLARS,
  install_steps: STATIC_INSTALL_STEPS,
  reviews: STATIC_REVIEWS,
  stats: STATIC_STATS,
};

function mapBootstrapToState(payload: any): Omit<SiteDataContextValue, 'isLive'> | null {
  if (!payload) return null;
  const b = payload.brand || {};
  const brand: SiteBrand = {
    name: b.name || DEFAULT_BRAND.name,
    tagline: b.tagline || DEFAULT_BRAND.tagline,
    email: b.email || DEFAULT_BRAND.email,
    phoneDisplay: b.phone_display || DEFAULT_BRAND.phoneDisplay,
    phoneHref: b.phone_href || DEFAULT_BRAND.phoneHref,
    whatsappNumber: b.whatsapp_number || DEFAULT_BRAND.whatsappNumber,
    website: b.website || DEFAULT_BRAND.website,
    address: b.address || DEFAULT_BRAND.address,
    logoUrl: resolveImageUrl(b.logo_url) || DEFAULT_BRAND.logoUrl,
    heroImage: resolveImageUrl(b.hero_image) || DEFAULT_BRAND.heroImage,
    privacyImage: resolveImageUrl(b.privacy_image) || DEFAULT_BRAND.privacyImage,
    blueLightImage: resolveImageUrl(b.blue_light_image) || DEFAULT_BRAND.blueLightImage,
    clearImage: resolveImageUrl(b.clear_image) || DEFAULT_BRAND.clearImage,
    socialLinks: Array.isArray(b.social_links) && b.social_links.length ? b.social_links : DEFAULT_BRAND.socialLinks,
  };

  const s = payload.shipping || {};
  const shipping: ShippingRule = {
    free_shipping_min_items: Number(s.free_shipping_min_items) || DEFAULT_SHIPPING.free_shipping_min_items,
    shipping_fee: s.shipping_fee !== undefined ? Number(s.shipping_fee) : DEFAULT_SHIPPING.shipping_fee,
    method_label: s.method_label || DEFAULT_SHIPPING.method_label,
  };

  const sec = payload.sections || {};
  const sections: SiteSections = {
    home_gallery:
      Array.isArray(sec.home_gallery) && sec.home_gallery.length
        ? sec.home_gallery.map((item: any) => ({ ...item, image: resolveImageUrl(item.image) }))
        : DEFAULT_SECTIONS.home_gallery,
    pillars: Array.isArray(sec.pillars) && sec.pillars.length ? sec.pillars : DEFAULT_SECTIONS.pillars,
    install_steps:
      Array.isArray(sec.install_steps) && sec.install_steps.length
        ? sec.install_steps
        : DEFAULT_SECTIONS.install_steps,
    reviews: Array.isArray(sec.reviews) && sec.reviews.length ? sec.reviews : DEFAULT_SECTIONS.reviews,
    stats: Array.isArray(sec.stats) && sec.stats.length ? sec.stats : DEFAULT_SECTIONS.stats,
  };

  const products: Product[] =
    Array.isArray(payload.products) && payload.products.length
      ? payload.products.map((p: any, idx: number) => ({
          ...p,
          id: p.id || idx + 1,
          image: resolveImageUrl(p.image),
        }))
      : STATIC_PRODUCTS;

  const blog: BlogPost[] =
    Array.isArray(payload.blog) && payload.blog.length
      ? payload.blog.map((post: any) => ({
          ...post,
          image: resolveImageUrl(post.image),
        }))
      : STATIC_BLOG;

  return { products, blog, brand, shipping, sections };
}

const SiteDataContext = createContext<SiteDataContextValue>({
  products: STATIC_PRODUCTS,
  blog: STATIC_BLOG,
  brand: DEFAULT_BRAND,
  shipping: DEFAULT_SHIPPING,
  sections: DEFAULT_SECTIONS,
  isLive: false,
});

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SiteDataContextValue>(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const mapped = mapBootstrapToState(JSON.parse(cached));
        if (mapped) return { ...mapped, isLive: true };
      }
    } catch {
      // ignore storage errors
    }
    return {
      products: STATIC_PRODUCTS,
      blog: STATIC_BLOG,
      brand: DEFAULT_BRAND,
      shipping: DEFAULT_SHIPPING,
      sections: DEFAULT_SECTIONS,
      isLive: false,
    };
  });

  useEffect(() => {
    let active = true;
    fetchWithTimeout<{ data: any }>('/public/bootstrap', {}, 4000)
      .then((res) => {
        if (!active || !res?.data) return;
        const mapped = mapBootstrapToState(res.data);
        if (mapped) {
          setState({ ...mapped, isLive: true });
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(res.data));
          } catch {
            // ignore storage quota errors
          }
        }
      })
      .catch(() => {
        // Silent fallback to static/cached data
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(() => state, [state]);
  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>;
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
