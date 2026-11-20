# BizPilot AI

> **Your Business. Your Data. Your AI Growth Partner.**

A multi-tenant business management and AI analytics platform for Indian wholesalers,
distributors, small manufacturers, and shop owners — sales, purchases, inventory, payments,
expenses, GST, profitability, and Gemini-powered insights.

**Stack:** React 19 + Vite + Tailwind v4 + shadcn/ui + Recharts · Express 5 + TypeScript ·
Supabase (Postgres + Auth + Storage) · Google Gemini (server-only) · Tesseract.js · jsPDF · SheetJS.

---

## Quick start

```bash
cd "/home/vansh/BizPilot AI"
npm install
cp .env.example .env      # then fill in the Supabase + Gemini values
npm run dev               # API :3001, web :5173
```

Open http://localhost:5173. The setup screen checks that the API is reachable and which
integrations are configured.

## Environment

| Variable | Exposure | Purpose |
|---|---|---|
| `SUPABASE_URL` | server | Supabase project URL |
| `SUPABASE_ANON_KEY` | server | Token verification only |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Admin queries; bypasses RLS |
| `VITE_SUPABASE_URL` | browser | Auth client |
| `VITE_SUPABASE_ANON_KEY` | browser | Auth client (public by design) |
| `GEMINI_API_KEY` | **server only** | AI features |
| `DATABASE_URL` | server / CLI | Apply migrations with `psql` |

Only `VITE_*` variables reach the browser bundle. Never add `VITE_` to a secret.

## Database

`docs/schema.sql` is the source of truth: tables, RLS policies, views, triggers, storage buckets.
Apply it once to a fresh Supabase project:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f docs/schema.sql
```

or paste the file into the Supabase SQL editor.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API + web together |
| `npm run dev:server` | Express with hot reload (`tsx watch`) |
| `npm run dev:client` | Vite dev server |
| `npm run typecheck` | TypeScript checks in both workspaces |
| `npm run build` | Compile server, build client |
| `npm start` | Run the built server (serves `client/dist` if present) |
| `npm run seed` | Load the demo business (requires Supabase env) |

## Project rules

The binding conventions — security, money/GST formulas, UI tokens, AI guardrails — are in
[`.cursorrules`](./.cursorrules) and [`PROJECT_OVERVIEW.md`](./PROJECT_OVERVIEW.md).

## Build status

- [x] **Phase 0** — workspace scaffold, design tokens, env validation, health check, schema written
  and verified (see [`docs/verification.md`](./docs/verification.md): totals, COGS, stock, GST,
  RLS isolation and cancellation reversal all pass)
- [ ] **Phase 1** — schema + RLS applied, seeded demo business, tenant isolation verified
- [ ] **Phase 2** — auth, onboarding, app shell, INR formatting
- [ ] **Phase 3** — products, parties, inventory, stock movements
- [ ] **Phase 4** — sales invoices, payments, COGS, PDF
- [ ] **Phase 5** — purchases, expenses, P&L
- [ ] **Phase 6** — dashboard, reports, Excel/PDF exports
- [ ] **Phase 7** — Gemini insights, chat, forecast, OCR
- [ ] **Phase 8** — responsive polish, security review, deploy guide
