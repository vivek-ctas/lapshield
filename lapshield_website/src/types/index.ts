export type Product = {
  id: number | string;
  slug: string;
  name: string;
  subtitle?: string;
  ribbon?: string;
  price: number;
  compare_at_price?: number;
  image: string;
  images?: Array<{ url: string; alt?: string }>;
  fullHtml?: string;
  size: string;
  screen_size?: number;
  type?: string;
  product_type?: string;
  is_privacy?: boolean;
  device_type?: 'laptop' | 'tablet' | 'mobile';
  brand?: string;
  device_name?: string;
  series?: string;
  model_numbers?: string[];
  model_years?: number[];
  aspect_ratio?: string;
  finish?: string;
  features?: string[];
  specs?: Record<string, string>;
  meta_title?: string;
  meta_description?: string;
  is_available?: boolean;
  description?: string;
  created_at?: string;
};

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  level: number;
  description?: string;
  image?: string;
  product_count: number;
  children: CategoryNode[];
}

export interface FacetOption {
  value: string;
  label: string;
  count: number;
}

export interface CatalogFacets {
  brands: FacetOption[];
  devices: FacetOption[];
  model_numbers: FacetOption[];
  series: FacetOption[];
  sizes: FacetOption[];
  years: FacetOption[];
  aspect_ratios: FacetOption[];
  types: FacetOption[];
  finishes: FacetOption[];
  device_types: FacetOption[];
  privacy: FacetOption[];
  availability?: FacetOption[];
  price: { min: number; max: number };
}

export interface CatalogParams {
  q?: string;
  category?: string;
  brand?: string[];
  device?: string[];
  model_number?: string[];
  series?: string[];
  size?: string[];
  year?: string[];
  aspect_ratio?: string[];
  type?: string[];
  finish?: string[];
  privacy?: string;
  availability?: 'in_stock' | 'out_of_stock';
  device_type?: string[];
  min_price?: string;
  max_price?: string;
  sort?: string;
  page?: number;
  limit?: number;
}

export interface CatalogResponse {
  results: Product[];
  page: number;
  limit: number;
  total_results: number;
  total_pages: number;
  relaxed: boolean;
  did_you_mean: string | null;
  facets: CatalogFacets;
}

export interface SearchResponse {
  products: Product[];
  categories: Array<{ id: string; name: string; slug: string; level: number }>;
  brands: Array<{ id: string; name: string; slug: string }>;
  did_you_mean: string | null;
  relaxed: boolean;
}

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

export interface SiteBootstrapData {
  products: Product[];
  blog: BlogPost[];
  brand: SiteBrand;
  shipping: ShippingRule;
  sections: SiteSections;
}

export type CartItem = {
  id: number | string;
  slug: string;
  name: string;
  price: number;
  image: string;
  size: string;
  type?: string;
  quantity: number;
};

export interface ApiEnvelope<T> {
  status: number;
  message: string;
  data: T;
}
