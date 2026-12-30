import { LapShieldWebsiteLoaderSVG } from '@/components/ui/lapshield-loader';

export default function Loading() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-white px-4 pb-16 pt-[calc(var(--header-h)+2rem)]">
      <LapShieldWebsiteLoaderSVG className="mx-auto h-48 w-auto" />
    </div>
  );
}
