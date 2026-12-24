export type Product = {
    id: number;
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
    id: number;
    quote: string;
    author: string;
    role: string;
    rating: number;
};
export declare const BRAND: {
    name: string;
    tagline: string;
    email: string;
    phoneDisplay: string;
    phoneHref: string;
    whatsappNumber: string;
    website: string;
    logoUrl: string;
    heroImage: string;
    privacyImage: string;
    blueLightImage: string;
    clearImage: string;
};
export declare const HOME_GALLERY: {
    id: string;
    title: string;
    image: string;
}[];
export declare const WHATSAPP_DEFAULT_MESSAGE = "Hello! Welcome to Lapshield. I would like help choosing a screen guard / bulk or custom cut inquiry.";
export declare function buildWhatsAppUrl(message?: string): string;
export declare const STATS: {
    value: string;
    label: string;
}[];
export declare const PILLARS: {
    id: string;
    title: string;
    desc: string;
}[];
export declare const INSTALL_STEPS: {
    num: string;
    title: string;
    desc: string;
}[];
export declare const PRODUCTS: {
    id: number;
    slug: string;
    name: string;
    subtitle: string;
    ribbon: string;
    price: number;
    image: string;
    fullHtml: string;
    size: string;
    type: string;
    description: string;
}[];
export declare const REVIEWS: {
    id: number;
    quote: string;
    author: string;
    role: string;
    rating: number;
}[];
//# sourceMappingURL=catalog.d.ts.map