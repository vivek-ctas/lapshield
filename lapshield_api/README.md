# Lapshield API

Backend API for Lapshield, built with **Node.js + Express 5 + TypeScript + Mongoose**.

The structure follows the same clean, modular conventions used in the ScanFlow API reference:
`config / routes / controllers / services / models / middlewares / validations / utils`.

## Requirements

- Node.js >= 20
- MongoDB

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

The API listens on `PORT` (default `3000`).

## Scripts

- `npm run dev` — start in watch mode (tsx)
- `npm run build` — compile TypeScript to `dist/`
- `npm start` — run compiled build
- `npm run lint` — lint with oxlint
- `npm run prettier` — format source
- `npm run seed:super-admin` — create the initial super admin

### Seed a super admin

```bash
SEED_ADMIN_EMAIL=admin@lapshield.in SEED_ADMIN_PASSWORD='StrongPass123' npm run seed:super-admin
```

## Project structure

```text
src/
  app.ts                 # Express app wiring (security, parsing, auth gate, routes, errors)
  index.ts               # Process bootstrap (DB connect, server listen, shutdown handlers)
  config/                # Env/config validation, logger, passport, roles, tokens
  routes/                # Route definitions (thin) + API router/public path registry
  controllers/           # HTTP layer (request/response only)
  services/              # Business logic (auth, token, email, user, common)
  models/                # Mongoose models + plugins (toJSON, paginate)
  middlewares/           # auth, validate, error converter/handler, sanitize, rate limit, context
  validations/           # Joi request schemas
  utils/                 # ApiError, catchAsync, pick, system log/error helpers
  emails/                # Email layout/constants/templates
  scripts/               # One-off scripts (seed super admin)
```

## Foundational modules included

- **Authentication (OTP email login)**: `POST /api/auth/send-otp`, `POST /api/auth/verify-otp`
- **Token lifecycle**: refresh + logout with refresh-token rotation/revocation
- **Session identity**: `GET /api/auth/me`, `PATCH /api/auth/me`
- **Role & permission management**: role map + `auth('permission')` guard
- **User management (admin)**: `/api/users` CRUD (protected by permissions)
- **Standardized error handling**: `ApiError` + error converter/handler + system error capture
- **Standardized response shape**: `{ status, message, data }`
- **Request validation**: Joi schemas via `validate()` middleware
- **Security baseline**: helmet, CORS, mongo-sanitize, rate limiting, JWT auth gate
- **Audit logging**: system log/error models and best-effort log writer
- **Email delivery**: Nodemailer transport with safe console fallback in dev/test

## Auth notes

- OTP login is for **existing, active** users (same pattern as the ScanFlow reference).
- In non-production, `BYPASS_EMAIL` + `BYPASS_OTP` can be set to skip real OTP delivery.
- All `/api/*` routes are protected by default except paths listed in `PUBLIC_PATHS` (`/auth`, `/health`).

## Environment

See `.env.example` for the full list. Required: `NODE_ENV`, `MONGODB_URL`, `JWT_SECRET`.
