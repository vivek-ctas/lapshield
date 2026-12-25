import type { Metadata } from "next";
import BlogPage from "../blog/page";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildMetadata({
  title: "Blog",
  description:
    "Lapshield blog: laptop screen guard guides, privacy screen tips, and display protection advice.",
  path: "/blog",
});

export default BlogPage;
