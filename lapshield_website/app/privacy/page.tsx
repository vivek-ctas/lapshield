import type { Metadata } from 'next';
import { buildMetadata, SITE_NAME } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Privacy Policy',
  description: `Privacy policy for ${SITE_NAME}. Learn how we handle your information.`,
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <main className="pt-[calc(var(--header-h)+1.5rem)] pb-20">
      <div className="container-wide max-w-3xl">
        <h1 className="font-display text-4xl font-bold text-foreground mb-6">Privacy Policy</h1>
        <p className="text-muted-foreground leading-7">
          Lapshield respects your privacy. We collect information you submit (such as name, email,
          phone, address, and order details) to process orders, respond to inquiries, and provide
          support. We do not sell your personal information. For privacy questions, contact us at{' '}
          <a className="text-primary underline" href="mailto:lapshieldcare@gmail.com">
            lapshieldcare@gmail.com
          </a>
          .
        </p>
      </div>
    </main>
  );
}
