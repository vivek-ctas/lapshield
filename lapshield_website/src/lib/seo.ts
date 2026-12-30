import type { Metadata } from 'next';

export const SITE_NAME = 'Lapshield';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://lapshield.in').replace(
  /\/+$/,
  '',
);
export const SITE_DESCRIPTION =
  'Lapshield makes millimeter-exact laptop screen guards: matte anti-glare, privacy, anti-blue-light, and clear HD protection for every laptop model.';
export const DEFAULT_OG_IMAGE = '/logo.avif';

function canonicalUrl(path: string) {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${clean === '/' ? '' : clean}`;
}

export function buildMetadata({
  title,
  description,
  path,
  ogImage,
  noIndex = false,
  type = 'website',
}: {
  title: string;
  description: string;
  path: string;
  ogImage?: string;
  noIndex?: boolean;
  type?: 'website' | 'article';
}): Metadata {
  const url = canonicalUrl(path);
  const image = ogImage ?? DEFAULT_OG_IMAGE;
  const fullTitle = `${title} | ${SITE_NAME}`;

  return {
    title: fullTitle,
    description,
    metadataBase: new URL(SITE_URL),
    alternates: { canonical: url },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      locale: 'en_IN',
      type,
      images: [{ url: image, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [image],
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true, googleBot: { index: true, follow: true } },
  };
}
