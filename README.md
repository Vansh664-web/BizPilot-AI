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
cp client/.env.example client/.env   # VITE_* browser keys
cp server/.env.example server/.env   # Supabase + Gemini secrets
npm run dev                          # API :3001, web :5173
```

Open http://localhost:5173. The app shell runs without keys; the dashboard's setup panel
reports which integrations are still missing.

## Environment

Two files, one boundary:

| Variable | File | Exposure | Purpose |
|---|---|---|---|
| `VITE_SUPABASE_URL` | `client/.env` | browser | Auth client |
| `VITE_SUPABASE_ANON_KEY` | `client/.env` | browser | Auth client (public by design) |
| `VITE_API_URL` | `client/.env` | browser | API base; empty uses the dev proxy |
| `SUPABASE_URL` | `server/.env` | server | Supabase project URL |
| `SUPABASE_ANON_KEY` | `server/.env` | server | Access-token verification |
| `SUPABASE_SERVICE_ROLE_KEY` | `server/.env` | **server only** | Admin queries; bypasses RLS |
| `GEMINI_API_KEY` | `server/.env` | **server only** | AI features |
| `DATABASE_URL` | `server/.env` | server / CLI | Apply migrations with `psql` |

Only `VITE_*` variables reach the browser bundle. Never add a `VITE_` prefix to a secret.

## Database

`supabase/schema.sql` is the source of truth: 16 tables, RLS policies, views, triggers, storage buckets.
It is idempotent — run it twice and it's safe. Apply it once to a fresh Supabase project:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql
```

or paste the file into the Supabase SQL editor.

Spec-name compat: where the spec used `contacts` / `transactions` / `transaction_items`,
the canonical tables are `parties`→`contacts` and `invoices`/`purchases` (+ items). Views
`public.transactions` and `public.transaction_items` present those names; inserts continue
through `invoices`/`purchases` (the accounting model needs separate sale/purchase tax rules).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API + web together |
| `npm run dev:server` | Express with hot reload (`tsx watch`) |
| `npm run dev:client` | Vite dev server |
| `npm run typecheck` | TypeScript checks in both workspaces |
| `npm run build` | Compile server, build client |
| `npm start` | Run the built server (serves `client/dist` if present) |

## Project rules

The binding conventions — security, money/GST formulas, UI tokens, AI guardrails — are in
[`.cursorrules`](./.cursorrules) and [`PROJECT_OVERVIEW.md`](./PROJECT_OVERVIEW.md).

## Build status

- [x] **Phase 0** — workspace scaffold, design tokens, env validation, health check, schema written
  and verified against PostgreSQL 18 (see [`docs/verification.md`](./docs/verification.md):
  totals, COGS, stock, GST, RLS isolation and cancellation reversal all pass)
- [x] **Phase 1** — React + TypeScript client, Express + TypeScript API, full shadcn/ui component
  set, per-app env files, responsive AppShell (collapsible sidebar, business switcher, quick
  transaction menu, user menu), routing for all eight modules
- [x] **Phase 2 (client)** — Supabase client config, Login/Signup/Onboarding pages, `/app/*`
  protected routes, business creation endpoint
- [ ] **Phase 2 (database)** — apply `supabase/schema.sql` to Supabase, then create a second user
  and verify tenant isolation
- [ ] **Phase 3** — products, parties, inventory, stock movements
- [ ] **Phase 4** — sales invoices, payments, COGS, PDF
- [ ] **Phase 5** — purchases, expenses, P&L
- [ ] **Phase 6** — dashboard KPIs, reports, Excel/PDF exports
- [ ] **Phase 7** — Gemini insights, chat, forecast, OCR
- [ ] **Phase 8** — responsive polish, security review, deploy guide
