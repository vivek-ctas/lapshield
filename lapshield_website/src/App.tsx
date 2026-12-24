import { useEffect } from "react";
import { Routes, Route, useLocation, useParams } from "react-router-dom";
import Layout from "@/components/layout";
import HomeScreen from "@/screens/home";
import ProductsScreen from "@/screens/products";
import ProductDetailScreen from "@/screens/product-detail";
import ReviewsScreen from "@/screens/reviews";
import ContactScreen from "@/screens/contact";
import CheckoutScreen from "@/screens/checkout";
import BlogListScreen from "@/screens/blog";
import BlogPostScreen from "@/screens/blog/post";
import { useSiteData } from "@/data/site-data";

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [pathname, hash]);
  return null;
}

function ProductDetailRoute() {
  const { slug = "" } = useParams();
  return <ProductDetailScreen slug={slug} />;
}

function BlogPostRoute() {
  const { slug = "" } = useParams();
  return <BlogPostScreen slug={slug} />;
}

function RootSlugRoute() {
  const { slug = "" } = useParams();
  const { blog, products, isLoading } = useSiteData();
  if (isLoading) {
    return (
      <div className="pt-32 pb-20 container-wide text-center text-muted-foreground">
        Loading...
      </div>
    );
  }
  if (blog.some((b) => b.slug === slug)) {
    return <BlogPostScreen slug={slug} />;
  }
  if (products.some((p) => p.slug === slug)) {
    return <ProductDetailScreen slug={slug} />;
  }
  return <NotFoundPage />;
}

function NotFoundPage() {
  return (
    <div className="pt-32 pb-20 container-wide text-center">
      <p className="section-label mb-3">404</p>
      <h1 className="font-display text-4xl font-bold text-foreground">Page not found</h1>
      <p className="mt-4 text-muted-foreground">The page you requested doesn&apos;t exist.</p>
      <a href="/" className="inline-flex mt-8 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary/90">Go home</a>
    </div>
  );
}

function PrivacyPage() {
  return (
    <div className="pt-28 pb-20">
      <div className="container-wide max-w-4xl">
        <p className="section-label mb-3">Legal</p>
        <h1 className="font-display text-4xl font-bold text-foreground">Privacy Policy</h1>
        <div className="mt-8 space-y-5 text-sm leading-7 text-muted-foreground rounded-2xl border border-border bg-white p-8">
          <p>Lapshield respects your privacy. We collect information you provide when placing an order or contacting us (such as name, email, phone number, and shipping details) to process orders and respond to inquiries.</p>
          <p>We use this information only for order fulfillment, customer support, and service communication. We do not sell your personal information.</p>
          <p>For privacy-related questions, contact us at <a className="text-primary hover:underline" href="mailto:lapshieldtechy@gmail.com">lapshieldtechy@gmail.com</a>.</p>
        </div>
      </div>
    </div>
  );
}

function TermsPage() {
  return (
    <div className="pt-28 pb-20">
      <div className="container-wide max-w-4xl">
        <p className="section-label mb-3">Legal</p>
        <h1 className="font-display text-4xl font-bold text-foreground">Terms of Service</h1>
        <div className="mt-8 space-y-5 text-sm leading-7 text-muted-foreground rounded-2xl border border-border bg-white p-8">
          <p>By using the Lapshield website and placing an order, you agree to provide accurate contact and delivery information.</p>
          <p>Product images and specifications are provided for reference. Please confirm your laptop model/size before ordering. Custom-cut orders may have specific sizing requirements.</p>
          <p>For order or policy questions, contact us at <a className="text-primary hover:underline" href="mailto:lapshieldtechy@gmail.com">lapshieldtechy@gmail.com</a>.</p>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Layout>
        <Routes>
          <Route path="/" element={<HomeScreen />} />
          <Route path="/products" element={<ProductsScreen />} />
          <Route path="/laptop-screen-protector" element={<ProductsScreen />} />
          <Route path="/products/:slug" element={<ProductDetailRoute />} />
          <Route path="/reviews" element={<ReviewsScreen />} />
          <Route path="/laptop-privacy-screen-reviews-or-real-customer-ratings" element={<ReviewsScreen />} />
          <Route path="/contact" element={<ContactScreen />} />
          <Route path="/laptop-privacy-screen-guard" element={<ContactScreen />} />
          <Route path="/checkout" element={<CheckoutScreen />} />
          <Route path="/blog" element={<BlogListScreen />} />
          <Route path="/blog-list" element={<BlogListScreen />} />
          <Route path="/blog/:slug" element={<BlogPostRoute />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/:slug" element={<RootSlugRoute />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Layout>
    </>
  );
}
