import type { Metadata } from "next";
import ContactPage from "../contact/page";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Custom Cuts & Enterprise Orders",
  description:
    "Get custom-cut laptop privacy screen guards and bulk enterprise orders with direct support from Lapshield.",
  path: "/contact",
});

export default ContactPage;
