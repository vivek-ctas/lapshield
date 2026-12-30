import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="pt-[calc(var(--header-h)+2rem)] pb-20 container-wide text-center">
      <p className="section-label mb-3">404</p>
      <h1 className="font-display text-4xl font-bold text-foreground">Page not found</h1>
      <p className="mt-4 text-muted-foreground">The page you requested doesn&apos;t exist.</p>
      <Link
        href="/"
        className="inline-flex mt-8 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary/90"
      >
        Go home
      </Link>
    </div>
  );
}
