import { apiFetch, resolveImageUrl } from '@/lib/api';
import type {
  ApiEnvelope,
  ShippingRule,
  SiteBootstrapData,
  SiteBrand,
  SiteSections,
} from '@/types';
import { mapApiProduct } from './products.service';
import { mapApiBlogPost } from './blog.service';

export const WHATSAPP_DEFAULT_MESSAGE =
  'Hello! Welcome to Lapshield. I would like help choosing a screen guard / bulk or custom cut inquiry.';

export const EMPTY_SHIPPING: ShippingRule = {
  free_shipping_min_items: 0,
  shipping_fee: 0,
  method_label: '',
};

export const EMPTY_BRAND: SiteBrand = {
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

export const EMPTY_SECTIONS: SiteSections = {
  home_gallery: [],
  pillars: [],
  install_steps: [],
  reviews: [],
  stats: [],
};

export function mapBootstrapPayload(payload: any): SiteBootstrapData | null {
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

  const products = Array.isArray(payload.products)
    ? payload.products.map((p: any, idx: number) => mapApiProduct(p, idx))
    : [];

  const blog = Array.isArray(payload.blog)
    ? payload.blog.map((post: any) => mapApiBlogPost(post))
    : [];

  return { products, blog, brand, shipping, sections };
}

export async function fetchSiteBootstrap(): Promise<{
  data: SiteBootstrapData | null;
  error: string | null;
}> {
  const { data, error } = await apiFetch<ApiEnvelope<any>>('/public/bootstrap');
  if (error || !data?.data) {
    return { data: null, error: error ?? 'Failed to load site data' };
  }
  const mapped = mapBootstrapPayload(data.data);
  if (!mapped) {
    return { data: null, error: 'Invalid server response' };
  }
  return { data: mapped, error: null };
}

export function buildWhatsAppLink(
  whatsappNumber: string,
  message = WHATSAPP_DEFAULT_MESSAGE,
): string {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}
