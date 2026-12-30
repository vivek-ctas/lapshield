# Lapshield Website (React + TypeScript + Vite + Tailwind)

Converted LapShield storefront (originally Next.js) into a React + TypeScript + Vite + Tailwind project. No Next.js.

## Stack

- React 19 + TypeScript + Vite 6
- react-router-dom 7 for client-side routing
- Tailwind CSS 3 with HSL design tokens (see `tailwind.config.ts` and `src/index.css`)
- framer-motion + lucide-react for animations and icons
- clsx + tailwind-merge (`cn` helper in `src/lib/utils.ts`)

## Commands

```bash
npm install
npm run dev      # dev server on http://localhost:5173
npm run build    # tsc -b && vite build
npm run preview  # preview production build
```

## Structure

- `src/main.tsx` — entry: BrowserRouter + CartProvider
- `src/App.tsx` — route table (home, products, product detail, reviews, contact, checkout, blog list/post, privacy, terms, 404) plus scroll/hash handling
- `src/cart.tsx` — cart context (`useCart`, `CartProvider`, `CartItem`)
- `src/screens/` — page compositions (home, products, product-detail, reviews, contact, checkout, blog index/post)
- `src/components/` — layout (Navigation, Footer, CartDrawer, Toast)
- `src/data/` — catalogue, blog data (`catalog.ts`, `blog.ts`)
- `src/lib/utils.ts` — `cn()` helper
- `src/index.css` — Tailwind directives, design tokens, base styles

## Notes

- `next/link` → `Link` with `to=`; `next/image` → plain `<img>`; `next/navigation` → `useLocation` from react-router-dom.
- Checkout posts to `/api/orders`; contact posts to `/api/leads`. When the API is not running, the checkout falls back to a local order confirmation and the contact form falls back to a prefilled mailto.
- Catalog data comes from `src/data/catalog.ts` (converted from the original JS).
