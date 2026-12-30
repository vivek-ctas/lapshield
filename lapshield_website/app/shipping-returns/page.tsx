import type { Metadata } from 'next';
import ShippingReturnsScreen from '@/screens/shipping-returns';
import { buildMetadata, SITE_NAME } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Shipping & Returns',
  description: `Shipping, delivery, and returns information for ${SITE_NAME} screen protectors.`,
  path: '/shipping-returns',
});

export default function ShippingReturnsPage() {
  return <ShippingReturnsScreen />;
}
