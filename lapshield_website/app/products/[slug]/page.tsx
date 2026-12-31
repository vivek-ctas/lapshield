import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProductDetailScreen from '@/screens/product-detail';
import { fetchProductBySlug } from '@/services/products.service';
import { buildMetadata, SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await fetchProductBySlug(slug);
  if (!product) {
    return buildMetadata({
      title: 'Product Not Found',
      description: 'The requested Lapshield product could not be found.',
      path: `/products/${slug}`,
      noIndex: true,
    });
  }
  return buildMetadata({
    title: product.meta_title || product.name,
    description:
      product.meta_description ||
      product.subtitle ||
      product.description ||
      `${product.name} — millimeter-exact laptop screen guard from Lapshield.`,
    path: `/products/${product.slug}`,
    ogImage: product.image || undefined,
  });
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { product, similarProducts } = await fetchProductBySlug(slug);
  if (!product) notFound();

  const productUrl = `${SITE_URL}/products/${product.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: product.name,
        image: (product.images && product.images.length
          ? product.images.map((i) => i.url)
          : [product.image]
        )
          .filter(Boolean)
          .map((url) => (url.startsWith('http') ? url : `${SITE_URL}${url}`)),
        description:
          product.meta_description || product.subtitle || product.description || product.name,
        sku: product.slug,
        brand: {
          '@type': 'Brand',
          name: product.brand || 'Lapshield',
        },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: product.price,
          url: productUrl,
          availability:
            product.is_available === false
              ? 'https://schema.org/OutOfStock'
              : 'https://schema.org/InStock',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Products', item: `${SITE_URL}/products` },
          { '@type': 'ListItem', position: 3, name: product.name, item: productUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailScreen
        slug={slug}
        initialProduct={product}
        initialSimilarProducts={similarProducts}
      />
    </>
  );
}
