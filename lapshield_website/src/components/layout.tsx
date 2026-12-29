import type { ReactNode } from "react";
import Navigation from "./navigation";
import Footer from "./footer";
import CartDrawer from "./cart-drawer";
import Toast from "./ui/toast";
import FloatingActions from "./floating-actions";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex flex-col relative">
      <Navigation />
      <main className="flex-1">{children}</main>
      <Footer />
      <CartDrawer />
      <FloatingActions />
      <Toast />
    </div>
  );
}
