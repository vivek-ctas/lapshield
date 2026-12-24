# Lapshield AI — Website 2.0

A responsive React storefront concept and Express/MongoDB API for a modern Lapshield experience.

## Included
- Premium responsive storefront with home, collection, device-fit finder, benefits, application steps, reviews and footer.
- Product category filters, search and demo shopping bag interactions.
- Shield AI chat widget. It uses the backend `/api/ai/chat` endpoint.
- AI endpoint supports OpenAI-compatible chat completions when an API key is configured; otherwise it uses a safe guided fallback.
- Express API, MongoDB Product and Lead schemas, health endpoint and product endpoint.
- Demo catalogue is included so the UI works even without MongoDB.

## Run locally
Requirements: Node.js 18+ and npm. MongoDB is optional for the frontend demo; required for persistent product/lead data.

```bash
npm run install:all
cp server/.env.example server/.env
# Optional: add OPENAI_API_KEY to server/.env
npm run dev
```

Frontend: http://localhost:5173  
API: http://localhost:5000/api/health

## Production build
```bash
npm run build
npm start --prefix server
```
Serve `client/dist` from a static host / reverse proxy and configure `CLIENT_URL`, `MONGODB_URI`, and the AI provider key on the server.

## Important before client approval / production
This is a review-ready frontend/backend starter, not a connected production commerce system. Confirm the actual SKU catalogue, exact compatible laptop model matrix, current prices, product photography, shipping/returns/warranty policies, payment gateway, inventory, order management, customer authentication and approved testimonials with the client. The product prices and compatibility selector options in this demo are illustrative. The review quote is explicitly illustrative and should be replaced with approved customer content. Never claim a laptop fit until the exact model dimensions are verified. Keep AI keys on the backend only.
