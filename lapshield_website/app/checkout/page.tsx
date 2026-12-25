import type { Metadata } from "next";
import CheckoutScreen from "@/screens/checkout";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Checkout",
  description: "Complete your Lapshield order securely.",
  path: "/checkout",
  noIndex: true,
});

export default function CheckoutPage() {
  return <CheckoutScreen />;
}
