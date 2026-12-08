# BizPilot AI

> **Your Business. Your Data. Your AI Growth Partner.**

[![CI](https://github.com/Vansh664-web/BizPilot-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/Vansh664-web/BizPilot-AI/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-007BA7.svg)](./LICENSE)
[![Vercel](https://img.shields.io/badge/Live-Demo-0A0A0C?logo=vercel)](https://bizpilot-ai-psi-three.vercel.app)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-0099D1?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-FF1E6E?logo=react&logoColor=white)](https://react.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-10B981?logo=supabase&logoColor=white)](https://supabase.com/)

A multi-tenant business management and AI analytics platform for Indian wholesalers,
distributors, small manufacturers and shop owners — sales, purchases, inventory, payments,
expenses, GST, profitability, Excel/PDF reports and Gemini-powered insights.

**Stack:** React 19 + Vite 8 + Tailwind v4 + shadcn/ui + Recharts · Express 5 + TypeScript ·
Supabase (Postgres + Auth + Storage) · Google Gemini (server-only) · Tesseract.js · jsPDF · SheetJS.

**Live:** https://bizpilot-ai-psi-three.vercel.app

![BizPilot AI landing page](docs/landing-hero.png)

---

## 1. Local setup

Requirements: **Node 20+**, npm 10+, a Supabase project (Postgres + Auth) and a Gemini API key.

```bash
git clone https://github.com/Vansh664-web/BizPilot-AI.git
cd BizPilot-AI
npm install

cp client/.env.example client/.env
cp server/.env.example server/.env
# Fill in the values described below.

npm run dev            # API on :3001, web on :5173
```

Open **http://localhost:5173**. Try the demo at **http://localhost:5173/demo** — it opens a seeded,
in-memory workspace with sample Indian trade data, no keys or signup needed. Sign-up/sign-in only
appear once the browser keys exist.

### Environment variables

Two files, one security boundary:

| Variable | File | Exposure | Purpose |
|---|---|---|---|
| `VITE_SUPABASE_URL` | `client/.env` | browser | Auth client — use `https://<ref>.supabase.co`, not the dashboard URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `client/.env` | browser | `sb_publishable_…` auth key (`VITE_SUPABASE_ANON_KEY` also works) |
| `VITE_API_URL` | `client/.env` | browser | API origin; leave empty locally to use the Vite proxy |
| `SUPABASE_URL` | `server/.env` | **server only** | Supabase project URL |
| `SUPABASE_ANON_KEY` | `server/.env` | **server only** | Verifies browser access tokens |
| `SUPABASE_SERVICE_ROLE_KEY` | `server/.env` | **server only** | Admin reads; still scoped to `business_id` (`SUPABASE_SECRET_KEY` is accepted) |
| `GEMINI_API_KEY` | `server/.env` | **server only** | AI chat, what-if and OCR parsing |
| `DATABASE_URL` | `server/.env` | CLI only | Applying SQL migrations with `psql` |
| `CLIENT_ORIGIN` | `server/.env` | server | CORS allow-list for the deployed web origin |

`VITE_*` is the *only* prefix Vite exposes to the browser. A service-role or Gemini key must
never carry that prefix. In production the server refuses to start without the four required
server secrets.

---

## 2. Database migration

`supabase/schema.sql` is the source of truth: 17 tables, RLS policies, views, triggers,
document numbering and storage buckets. It is idempotent.

**Fresh project — paste into the Supabase SQL editor, or run:**

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql
# Required for the RAG engine (pgvector, embeddings table, match RPC):
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/rag_migration.sql
```

`rag_migration.sql` requires the `vector` extension, available on Supabase out of the box.

**Existing project — re-run the same files.** It uses `create table if not exists`,
`create or replace view/function`, and `drop policy if exists … create policy …`, so applying
it again upgrades views and policies without dropping data. Re-apply after every release that
touches `supabase/schema.sql` (Phase 11 adds extended client fields and richer party-balance
columns; `rag_migration.sql` adds pgvector and the scoped match RPC).

Then create an account in the app. The first business is created during onboarding and the
signed-in user becomes its `owner`.

### Tenant isolation model

- The browser only talks to the Express `/api` using the Supabase access token.
- Every business route runs `requireAuth` → `requireBusiness`, resolves membership from
  `business_members`, and filters **every** query by that `business_id`.
- Admin (service-role) access is used only after membership is verified; it never trusts a
  `business_id` from the request body.
- Reporting views use `security_invoker = true`.
- `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` exist only in `server/.env`.

Spec-name compat: the canonical tables are `contacts`, `invoices`/`invoice_items` and
`purchases`/`purchase_items`. Views `public.transactions` and `public.transaction_items`
expose the spec names for reporting clients.

---

## 3. Verify locally

```bash
npm run typecheck     # both workspaces
npm run build         # server -> server/dist, client -> client/dist
npm start             # serves API + built SPA from :3001
curl http://localhost:3001/api/health
```

A healthy response reports `supabase: configured` and `gemini: configured`. When keys are
missing, non-auth routes still start so the setup panel can guide you.

### Developer guest preview (no keys needed)

In a local dev build on `localhost` / `127.0.0.1`, the sign-in and sign-up screens show a
**Continue as guest** button. It opens a seeded, in-memory demo workspace with products,
parties, invoices, expenses, reports and AI previews. Guest writes are discarded on refresh.

Developer shortcut: open **http://localhost:5173/login?guest=1** — or add `?guest=1` to any
local app URL — to enter the preview immediately.

Guest mode is gated to development — production builds never show or accept it unless
`VITE_DEV_GUEST_MODE=true` is explicitly set at build time.

---

## 4. Deployment

**Live frontend:** https://bizpilot-ai-psi-three.vercel.app

The frontend and API deploy independently.

### Frontend — Vercel

`vercel.json` is included. Import the repository with these settings:

- Framework preset: **Vite**
- Root directory: repository root
- Build command: `npm install && npm run build -w client`
- Output directory: `client/dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_URL`

`VITE_API_URL` must be the public API origin (e.g. `https://api.example.com`), with no
trailing `/api`. The SPA rewrite in `vercel.json` keeps `/app/*` routes working on refresh.

### API — Render / Railway / Fly.io

Build and start commands (already defined in `server/package.json`):

```bash
npm install
npm run build -w server
npm run start -w server       # or npm run start:prod -w server
```

Set `NODE_ENV=production` and all server secrets in the platform dashboard. The service
serves `client/dist` too when that folder is present, so a single container can host both.
CORS `CLIENT_ORIGIN` must exactly match the deployed web origin.

### Production checklist

1. Apply `supabase/schema.sql` to the production database.
2. Confirm RLS is enabled on every business table and both required keys are server-only.
3. Sign in, create a business, then create a second user and confirm they cannot see the
   first business's records.
4. Run `/api/health` against the deployed API.
5. Check an Excel and a PDF export from `/app/reports` with real data.

---

## 5. Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API + web together |
| `npm run dev:server` | Express with hot reload (`tsx watch`) |
| `npm run dev:client` | Vite dev server |
| `npm run typecheck` | TypeScript checks in both workspaces |
| `npm run build` | Compile server and build client |
| `npm start` | Run the built server (serves `client/dist` if present) |
| `npm run start:prod` | Same, with `NODE_ENV=production` |

## 6. Modules

| Route | Module |
|---|---|
| `/app/dashboard` | KPIs, health score, trends, alerts, demo data |
| `/app/inventory` | Products, stock movements, CSV/XLSX import |
| `/app/transactions` | GST sales invoices and purchase bills |
| `/app/finance` | Expense logging and P&L |
| `/app/clients` | 360° client CRM, health/churn summary, payment ledger |
| `/app/ocr` | Gemini + Tesseract bill extraction |
| `/app/operator` | AI Operator: daily briefing, approvals, prepared POs/invoices/follow-ups, EOD report |
| `/app/ai-assistant` | RAG-grounded chat, general assistant, and what-if simulator |
| `/app/automations` | Payment reminders, restock PO drafts, CEO digest, simulator |
| `/app/reports` | P&L, sales register, inventory valuation, ageing, Excel/PDF |

## 7. Executive intelligence (Phase 11)

- **Design system:** forced-dark Jet Black theme (default and only mode: `#0A0A0C` canvas /
  `#121318` cards) with Cerulean Blue primary (`#007BA7`) and Neon Rose accent (`#FF1E6E`).
  Light-theme toggling was removed so every route renders dark. All money uses Indian
  numbering (`₹1,25,000`).
- **Top navigation:** brand left, floating pill navigation centre, global `⌘K` search,
  notification badge and profile right.
- **Dashboard:** 12-column workspace with a docked AI copilot, AI morning briefing, four smart
  KPI cards (sparklines and arc gauges), Revenue vs Expenses / Demand vs Stock toggle, category
  donut, top clients, activity table and receivables follow-up queue.
- **RAG engine:** `supabase/rag_migration.sql` enables pgvector with a strictly business-scoped
  `match_business_embeddings` RPC. `server/src/services/ragService.ts` embeds business records
  with `text-embedding-004`, auto-indexes writes, and `/api/ai/chat` combines the top 8 retrieved
  chunks with live SQL aggregates so answers cite sources like `[Client: Sharma Traders]`.
  Rebuild an index with `POST /api/ai/reindex`.
- **AI Copilot:** the docked panel on the dashboard is a real, general-purpose assistant. It answers
  general questions (weather, coding, math, writing, advice), uses Gemini server-side, and can
  answer business questions from live data. Express exposes `POST /api/assistant`; Vercel demo mode
  calls the same engine through `/api/assistant`.
- **Voice copilot:** `POST /api/ai/voice-tts` speaks replies with Microsoft Edge neural voices
  (Indian English/Hindi, no API key or paid provider) and streams MP3 to the client. The browser
  falls back to `speechSynthesis` when the endpoint is unavailable. Voice commands themselves run
  through `/api/ai/voice-command` and are limited to in-app business actions.
- **Automations:** `/api/automations/reminders`, `/restock` and `/digest` power the four
  workflows on `/app/automations`.

## 8. AI Operator (Phase 12)

The AI Operator turns the dashboard into an operating loop instead of a report:

1. **Morning briefing** — today’s sales, profit, overdue receivables, low stock and health score.
2. **Detect and decide** — low-stock items get demand-based purchase quantities; overdue clients
   get personalised follow-ups; repeat customers whose reorder window has arrived get draft GST
   invoices. Each suggestion is persisted per business per day in `ai_operations`.
3. **Owner approval** — `POST /api/ai/operator/actions/:id/approve` is owner/admin only. Approving
   creates a draft purchase order, draft invoices, or ready-to-send WhatsApp messages.
4. **Close of day** — `GET /api/ai/operator/report` returns sales, COGS, expenses, net profit,
   collections, top products/clients, approvals and tomorrow’s focus list.

The full experience lives at `/app/operator`; the dashboard shows the live briefing and approval
queue. Guest preview mode has an equivalent in-memory engine, so the deployed Vercel demo works
without server keys.

## 9. Status

- [x] **Phases 0–9** — scaffold, auth, inventory, transactions, finance, CRM, AI, reports/exports
- [x] **Phase 10** — security/isolation audit, loading & empty states, 375 px pass, rounding,
  deployment config, documentation
- [x] **Phase 11** — executive design system, dashboard widgets, 360° CRM, pgvector RAG and
  AI automation suite
- [x] **Phase 12** — AI Operator: briefing, low-stock/dues detection, purchase and invoice
  preparation, owner approvals, follow-ups and end-of-day report
- [x] **Phase 13** — Real AI Copilot: general-purpose answers, weather/date tools, business context,
  Vercel serverless assistant for guest mode
- [ ] **Live Supabase verification** — add real keys and apply both `supabase/schema.sql` and
  `supabase/rag_migration.sql`

Binding conventions live in [`.cursorrules`](./.cursorrules) and
[`PROJECT_OVERVIEW.md`](./PROJECT_OVERVIEW.md).

## Contributing

Contributions are welcome — read [CONTRIBUTING.md](./CONTRIBUTING.md) and the
[Code of Conduct](./CODE_OF_CONDUCT.md) first. Report security issues privately per
[SECURITY.md](./SECURITY.md) instead of opening a public issue.

---

## License

Released under the [MIT License](./LICENSE).
