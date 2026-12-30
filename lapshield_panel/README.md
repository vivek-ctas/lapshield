# Lapshield Panel

A React + TypeScript + Vite + Tailwind basic panel for Lapshield, following the structure of `scanflow_panel` (src/app, src/configs, src/contexts, src/hooks, src/utils, src/components, src/styles) but implemented with plain React (no Next.js).

## Stack

- React 19 + TypeScript
- Vite 6
- Tailwind CSS 3 (with HSL design tokens)
- react-router-dom 7 (client-side routing)

## Commands

```bash
npm install
npm run dev      # dev server on http://localhost:5174
npm run build    # tsc -b && vite build
npm run preview  # preview production build
```

## Structure

```
src/
  index.tsx          → Entry: createRoot + createBrowserRouter
  global.d.ts
  vite-env.d.ts
  app/
    App.tsx
    (public)/route.tsx
    (control-panel)/route.tsx
  configs/
    navigationConfig.ts
  contexts/
    AppContext.tsx
  hooks/
  utils/
  components/
  styles/
```

## Routes

- `/` — Public route
- `/control-panel` — Control panel route

## Notes

- All `<img>` have `alt` attributes.
- No Headless UI, no Next.js.
- Basic setup only; features to be added following this structure.
