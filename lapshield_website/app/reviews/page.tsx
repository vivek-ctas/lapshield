import type { Metadata } from "next";
import ReviewsScreen from "@/screens/reviews";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Customer Reviews",
  description:
    "Read real customer reviews and ratings for Lapshield laptop screen guards, including privacy, matte anti-glare, and clear HD protectors.",
  path: "/reviews",
});

export default function ReviewsPage() {
  return <ReviewsScreen />;
}
