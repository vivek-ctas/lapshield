import type { Metadata } from "next";
import ContactScreen from "@/screens/contact";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Custom Cuts & Enterprise Orders",
  description:
    "Contact Lapshield for custom-cut laptop screen guards, bulk enterprise orders, and millimeter-exact display fitment support.",
  path: "/contact",
});

export default function ContactPage() {
  return <ContactScreen />;
}
