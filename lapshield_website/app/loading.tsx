import LapShieldLoaderSVG from "@/components/ui/LapShieldLoaderSVG";

export default function Loading() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-background p-6">
      <LapShieldLoaderSVG theme="light" label="LOADING" className="h-64 sm:h-72 w-auto" />
    </div>
  );
}
