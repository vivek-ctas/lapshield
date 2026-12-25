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
