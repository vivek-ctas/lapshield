import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { fetchWithTimeout, resolveImageUrl } from '@/lib/api';

const CACHE_KEY = 'lapshield_site_bootstrap_v1';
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
}

const DEFAULT_SHIPPING: ShippingRule = {
  free_shipping_min_items: 3,
  shipping_fee: 80,
  method_label: 'Standard Shipping By Delhivery / Amazon / Shiprocket',
};

const DEFAULT_BRAND: SiteBrand = {
  name: 'Lapshield',
  tagline: 'Millimeter-exact laptop screen guards, factory-direct.',
  email: 'lapshieldtechy@gmail.com',
  phoneDisplay: '9519521212',
  phoneHref: 'tel:+919519521212',
  whatsappNumber: '919519521212',
  website: 'www.lapshield.in',
  address: 'Hyderabad, Telangana, India',
  logoUrl:
    'https://assets.zyrosite.com/cdn-cgi/image/format=auto,w=768,fit=crop/2SpwSwMzOzgJrLgJ/site-logo-copy-N6pAfa71bneHKv4a.png',
  heroImage: '',
  privacyImage: '',
  blueLightImage: '',
  clearImage: '',
  socialLinks: [
    { name: 'Facebook', href: 'https://www.facebook.com/' },
    { name: 'Instagram', href: 'https://www.instagram.com/' },
    { name: 'LinkedIn', href: 'https://www.linkedin.com/' },
    { name: 'X', href: 'https://www.twitter.com/' },
  ],
};

const EMPTY_SECTIONS: SiteSections = {
  home_gallery: [],
  pillars: [],
  install_steps: [],
  reviews: [],
  stats: [],
};

function mapBootstrapToState(payload: any): Omit<SiteDataContextValue, 'isLive' | 'isLoading'> | null {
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
    heroImage: resolveImageUrl(b.hero_image),
    privacyImage: resolveImageUrl(b.privacy_image),
    blueLightImage: resolveImageUrl(b.blue_light_image),
    clearImage: resolveImageUrl(b.clear_image),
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
    home_gallery: Array.isArray(sec.home_gallery)
      ? sec.home_gallery.map((item: any) => ({ ...item, image: resolveImageUrl(item.image) }))
      : [],
    pillars: Array.isArray(sec.pillars) ? sec.pillars : [],
    install_steps: Array.isArray(sec.install_steps) ? sec.install_steps : [],
    reviews: Array.isArray(sec.reviews) ? sec.reviews : [],
    stats: Array.isArray(sec.stats) ? sec.stats : [],
  };

  const products: Product[] = Array.isArray(payload.products)
    ? payload.products.map((p: any, idx: number) => ({
        ...p,
        id: p.id || idx + 1,
        image: resolveImageUrl(p.image),
      }))
    : [];

  const blog: BlogPost[] = Array.isArray(payload.blog)
    ? payload.blog.map((post: any) => ({
        ...post,
        image: resolveImageUrl(post.image),
      }))
    : [];

  return { products, blog, brand, shipping, sections };
}

const SiteDataContext = createContext<SiteDataContextValue>({
  products: [],
  blog: [],
  brand: DEFAULT_BRAND,
  shipping: DEFAULT_SHIPPING,
  sections: EMPTY_SECTIONS,
  isLoading: true,
  isLive: false,
});

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SiteDataContextValue>(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const mapped = mapBootstrapToState(JSON.parse(cached));
        if (mapped) return { ...mapped, isLoading: false, isLive: true };
      }
    } catch {
      // ignore storage errors
    }
    return {
      products: [],
      blog: [],
      brand: DEFAULT_BRAND,
      shipping: DEFAULT_SHIPPING,
      sections: EMPTY_SECTIONS,
      isLoading: true,
      isLive: false,
    };
  });

  useEffect(() => {
    let active = true;
    fetchWithTimeout<{ data: any }>('/public/bootstrap', {}, 12000)
      .then((res) => {
        if (!active || !res?.data) return;
        const mapped = mapBootstrapToState(res.data);
        if (mapped) {
          setState({ ...mapped, isLoading: false, isLive: true });
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(res.data));
          } catch {
            // ignore storage quota errors
          }
        }
      })
      .catch(() => {
        if (active) {
          setState((prev) => ({ ...prev, isLoading: false }));
        }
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
