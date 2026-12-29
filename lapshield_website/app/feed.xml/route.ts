import { NextResponse } from "next/server";
import { fetchProducts } from "@/services/products.service";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const { products } = await fetchProducts();

  const itemsXml = products
    .map((p) => {
      const link = `${SITE_URL}/products/${encodeURIComponent(p.slug)}`;
      const availability = p.is_available === false ? "out_of_stock" : "in_stock";
      const desc = p.meta_description || p.subtitle || p.description || p.name;
      return `
    <item>
      <g:id>${escapeXml(String(p.id))}</g:id>
      <g:title>${escapeXml(p.name)}</g:title>
      <g:description>${escapeXml(desc)}</g:description>
      <g:link>${escapeXml(link)}</g:link>
      ${p.image ? `<g:image_link>${escapeXml(p.image)}</g:image_link>` : ""}
      <g:condition>new</g:condition>
      <g:availability>${availability}</g:availability>
      <g:price>${Number(p.price).toFixed(2)} INR</g:price>
      <g:brand>${escapeXml(p.brand || "Lapshield")}</g:brand>
      <g:product_type>${escapeXml(p.type || "Screen Protector")}</g:product_type>
    </item>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Lapshield Product Feed</title>
    <link>${escapeXml(SITE_URL)}</link>
    <description>Millimeter-exact laptop screen guards and privacy filters</description>${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
    },
  });
}
