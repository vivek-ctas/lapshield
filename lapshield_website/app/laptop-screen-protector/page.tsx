import type { Metadata } from "next";
import ProductsPage from "../products/page";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildMetadata({
  title: "Laptop Screen Guards",
  description:
    "Shop millimeter-exact laptop screen guards: privacy, matte anti-glare, blue-light, and clear HD protection with a perfect fit.",
  path: "/products",
});

export default ProductsPage;
