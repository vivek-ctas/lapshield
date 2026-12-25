import type { Metadata } from "next";
import ReviewsPage from "../reviews/page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Customer Reviews",
  description:
    "Real customer ratings and reviews for Lapshield laptop privacy screen guards and screen protectors.",
  path: "/reviews",
});

export default ReviewsPage;
