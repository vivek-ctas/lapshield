import type { Metadata } from 'next';
import { buildMetadata, SITE_NAME } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Terms of Service',
  description: `Terms of service for ${SITE_NAME} orders and website use.`,
  path: '/terms',
});

export default function TermsPage() {
  return (
    <main className="pt-[calc(var(--header-h)+1.5rem)] pb-20">
      <div className="container-wide max-w-3xl">
        <h1 className="font-display text-4xl font-bold text-foreground mb-6">Terms of Service</h1>
        <p className="text-muted-foreground leading-7">
          By using the {SITE_NAME} website and placing an order, you agree to provide accurate
          information and to use the site lawfully. Product availability, pricing, and shipping
          timelines may change. For support or order questions, contact{' '}
          <a className="text-primary underline" href="mailto:lapshieldcare@gmail.com">
            lapshieldcare@gmail.com
          </a>
          .
        </p>
      </div>
    </main>
  );
}
