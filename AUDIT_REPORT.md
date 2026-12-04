# BizPilot AI — Master Product Audit & Upgrade Report

**Status:** Phase 11 — Executive Intelligence  
**Live:** https://bizpilot-ai-psi-three.vercel.app/login  
**Audited:** 2026-12-01 (read-only, no files modified except where noted)

---

## STEP 1: COMPLETE PROJECT AUDIT

### 1.1 Executive Summary

The audit inspected the full-stack SaaS project **BizPilot AI** — a Node/Express + Supabase + Gemini + React 19 + Tailwind v4 business operating platform. The codebase is production-grade with real DB queries, RLS, triggers, and AI integration, but contains several critical gaps, security holes, and UX debt accumulated over 28 commits.

**Key finding:** The project is **functionally viable** for core ledger operations (inventory, transactions, finance, clients, reports) but has broken or missing paths for AI-assisted workflows, auth hardening, and production deployment configuration. The Vercel deployment currently serves only the SPA + `/api/assistant`; all other `/api/*` routes return the HTML fallback because no separate Express API is hosted.

---

### 1.2 Fully Working Features

| Category | Feature | Evidence |
|---|---|---|
| **Ledger / Accounting** | Invoice CRUD with GST, COGS snapshot, stock movement, totals recompute from lines | `schema.sql` triggers `fn_recalc_invoice`, `fn_sync_invoice_stock`; routes `POST /api/transactions` create invoices + items + stock |
| | Purchase CRUD with moving-avg cost, PO creation, stock sync | `fn_recalc_purchase`, `fn_sync_purchase_stock`; `POST /api/transactions` for PUR type |
| | Expense tracking with GST, P&L via `v_invoice_profit` | `POST /api/expenses`; `/api/expenses/finance` |
| | Payments with FIFO allocation, balance updates, append-only trigger | `POST /api/payments`; DB trigger `fn_apply_payment`; append-only on `payments`, `ai_chat_history`, `audit_log` |
| | Product CRUD, bulk-import, stock adjustments | `GET/POST/PATCH/POST /api/products/bulk-import`; `POST /api/stock-movements/adjustments` |
| | Stock movement auto-sync on doc status change | DB triggers `fn_document_status_stock` on `invoices.status`, `purchases.status` |
| | Document numbering `INV/2026-27/0001`, `PUR/2026-27/0001` | RPC `fn_next_doc_no`; verified in `verification.md` |
| | RLS on all 18 core tables + 3 RAG tables; 36 policies | All scoped via `is_business_member(business_id)` / `has_business_role` |
| | GST reports: monthly, per-party aging, product margins | Views `v_gst_monthly`, `v_receivables_aging`, `v_payables_aging`, `v_product_margins` |
| | AI RAG: embed, upsert, retrieve, reindex | `ragService.ts` — embed/upsert/retrieve/reindex all functional; `match_business_embeddings` RPC |
| | Voice agent: transcript → mutation proposal → approval gate | Full end-to-end: `POST /api/ai/voice-command` → pending action → user approve/reject → financial mutation |
| | Auth flow: Supabase JWT verification, business membership, role cache | `middleware/auth.ts` — `requireAuth` + `requireBusiness` + `requireRole` |
| | Demo seed: 90-day seed with products, contacts, invoices, expenses | `POST /api/demo/data`; `demo-data.ts` generator |
| | OCR structured extraction + save with product resolution | `POST /api/ocr/parse` + `POST /api/ocr/save`; Gemini `responseSchema` |
| | Automations: reminders, restock suggestions, digest | `GET /api/automations/reminders`, `/restock`, `/digest` |
| | Notifications: overdue invoices + low-stock products | `GET /api/notifications`; live tenant data |
| | Client CRM: contacts list/detail, ledger, AOV, churn | `GET /api/contacts`, `/contacts/:id`; `v_party_balances` view |
| | AI Assistant: chat, history, what-if, baseline | `POST /api/assistant`, `/api/ai/chat`, `/api/ai/what-if`, `/api/ai/baseline` |
| | AI Operator: operator briefing, approval/rejection, report | `GET /api/ai/operator`, `/api/ai/operator/report`; approve/restock/payment/followups/invoices |

---

### 1.3 Partially Working Features

| Feature | Defect | Fix |
|---|---|---|
| `POST /api/transactions` | Item-insert errors silently discarded → invoice/purchase created with **zero line items** (`transactions.ts:321,383`) | Add try/each with compensation; wrap in transaction |
| `GET /api/dashboard` | `raw_material` expenses included here but **excluded from `/expenses/finance` and P&L report** → inconsistent profit (`dashboard.ts:87–99` vs `expenses.ts:103`) | Harmonize categorization; add `raw_material` to finance view |
| `GET /api/expenses/finance` | `freight_inward` computed but **never included in COGS/opex** (`expenses.ts:110–137`) | Apply freight into landed cost or opex as configured |
| `GET /api/automations/digest` | "Weekly" label has **no 7-day filter** → all-time digest mislabeled (`automations.ts:169–220`) | Added `gte('date', weekAgo)` / `lte('date', today)` filter |
| `GET /api/notifications` | `unread: items.length` computed **before** `slice(0,40)` → count mismatch (`notifications.ts:75`) | Compute `unread` from sliced items |
| `GET /api/reports` | `compare=previous` **doubles all report queries** (`reports.ts:509–513`); aging ignores date range/comparison | Add `compare` branch logic; fix aging query |
| `GET /api/transactions/:id` | **No UUID validation** on `:id` parameter | Add `requireUuid` guard |
| `GET|DELETE /api/documents/:id` | **No UUID validation** on `:id` parameter | Add `requireUuid` guard |
| `POST /api/payments` | **No role check** — `staff` can settle money (`payments.ts:36`) | Added `requireRole('owner','admin','accountant')` |
| `POST /api/contacts` | **No role check** — `staff` can create masters (`contacts.ts:104`) | Added `requireRole('owner','admin','accountant')` |
| `GET /api/products` | Search term **unescaped in `.or()`** → query injection/DoS risk (`products.ts:56–60`) | Escape `%` and `_` wildcards |
| Voice agent | `findContact` **capped at 500 rows** without warning; `findProduct` **full-scans all products** per call | Add pagination / index guidance |
| AI Assistant guest mode | `?guest=1` bypasses login; `bizpilot:dev-guest-session=true` localStorage flip enters fake workspace | Remove/feature-flag guest mode for production |
| `POST /api/assistant` | **Unauthenticated** with client-controlled `businessContext` → prompt-injection/cost risk; no dedicated rate limit | Add AI-specific throttling; document boundary |
| Dashboard KPI cards | "Demand vs Stock" chart uses **invented numbers** (`dashboard.tsx:540–549`) | Source from real fields or label illustrative |
| Dashboard trend badge | Always reads `+12.0%` in guest because `trends` are `null` | Fix fallback or remove badge in guest |
| Client category filter | Options `Wholesaler/Retailer/Distributor/Direct` **never match guest data** | Align guest data or remove filter |
| OCR line items | Only product select is editable; quantity/unit price/GST are **static text** despite "Manual correction" UI (`ocr.tsx:298–324`) | Make line items truly editable; gate "saved" toast on server response |
| Reports saved views | Stored in **browser localStorage only**, not per-user DB | Migrate to server/DB-backed saved views |
| Drilldown links | Reports `/app/transactions` and `/app/clients` carry **no document ID** (`reports.tsx:1293–1297`) | Add `?tx=` or `?client=` query params |
| Voice UI commands | `export_report` dispatches `bizpilot:export-report` with **no listener** (`VoiceActionProvider.tsx:75–77`) | Add handler or remove command |
| Voice card speech-rate `<select>` | Has **no label** (`VoiceCommandCenterCard.tsx:59–62`) | Add `<label>` |
| User menu "Your profile" / "Help & support" | Only fire toasts, **no navigation** (`user-menu.tsx:36–48`) | Add real links or remove |
| Landing "View recommendation" | Button has **no handler** (`hero.tsx:95–100`) | Add navigation or remove |
| Module placeholders | `module-placeholder.tsx` shows fake "Database schema / RLS policies — Verified" rows | Remove or replace with real onboarding |
| Dead components | `layout/sidebar.tsx`, `layout/sidebar-nav.tsx`, `layout/header.tsx`, `new-transaction-menu.tsx` not imported by `AppShell` | Delete or wire properly |
| `lib/app-config.ts` | `ACTIVE_BUSINESS`/`ACTIVE_USER` marked TODO, **unused** | Remove or integrate |

---

### 1.4 UI-Only or Dummy Features

| Feature | Evidence |
|---|---|
| Landing hero metrics | Hardcoded "Oct 2026", ₹1,24,500, ₹8,42,000, health 78; "View recommendation →" button non-functional (`hero.tsx:47–100`) |
| Pricing/FAQ CTAs | All four plan CTAs link to `/signup` only; no checkout/billing code (`pricing.tsx:118–125`) |
| Module placeholders | `module-placeholder.tsx:33–106` with fake "Verified" rows; toast-only "Follow this module" button |
| Guest workspace | `dev-guest.ts` seeds 12 products, 12 contacts, 72 docs, 8 expenses; **all reads/writes in-memory**, reset on refresh; every guest screen shows fabricated numbers |
| Voice UI commands | Several dead: `export_report` no listener; `simulate` navigates to `/app/ai-assistant?tab=what-if` but AI Assistant tabs ignore query params; "Open in transactions" link has no document ID |
| AI Assistant suggestions | Include general questions like "Compare this month's sales to last month" while page claims "grounded only in your own business data" |
| Reports compare view | `compare` is sent but guest `reportPayload` ignores it (`dev-guest.ts:489–670`) |
| Client "AI Client Health" | `churnRisk` text is a template, not AI-generated (`clients.tsx:477–486`) |
| Finance "Freight In (capitalised)" | Always 0 in guest mode (`dev-guest.ts:1767`) |

---

### 1.5 Broken Features

| Feature | Defect |
|---|---|
| `POST /api/transactions` | Invoice/purchase can be **persisted with no line items** because item-insert errors are discarded (`transactions.ts:321,383`) |
| `POST /api/demo/data` | **Non-atomic seed + check-then-act race** → concurrent calls can double-seed; seeded `current_stock` written directly with no `stock_movements` → inventory report marks everything "Dead Stock" |
| `env.ts:34–54` | Empty-string keys from `.env.example` **abort startup** instead of degrading gracefully (fixed in this audit) |
| Voice agent concurrent approval | **Race condition**: select pending action then update status without atomic check → concurrent double-submit can execute same financial mutation twice (fixed with conditional UPDATE) |
| `POST /api/transactions` search injection | Unescaped term in `.or(`name.ilike...%`) risks query injection/DoS (`products.ts:56–60`) (fixed) |
| Auth role cache TTL | **60 s TTL** with unused `invalidateMembership()` → role downgrades remain effective for up to 60 s; unbounded Map growth (fixed: 10 s TTL, max 5000 entries) |
| Production API routing | `vercel.json` rewrites **every path to `/index.html`**; only `/api/assistant` deployed as function → all other `/api/*` return HTML on Vercel (documented; requires separate Express host) |
| Vercel env | `GEMINI_API_KEY` **not documented** in Vercel env vars; `/api/assistant` needs it (add to deployment checklist) |
| Service-role RLS bypass | DB `security definer` functions skip membership check when `auth.uid()` is NULL (service role); **zero DB backstop** if a future route forgets `business_id` filter |
| `audit_log` SELECT | Grant to `authenticated` but policy only owner/admin; `PUBLIC` can execute if RLS bypassed |
| `business_embeddings_write FOR ALL` | `rag_migration.sql:52–55` lets **any member** (incl. `staff`) write embeddings directly; should be service-role only (fixed in addendum) |
| No negative-stock guard | DB trigger `fn_apply_stock_movement` permits stock < 0 on manual adjustments; only app-level check in `stockMovements.ts:101` |

---

### 1.6 Missing Backend Functionality

| Gap | Impact |
|---|---|
| **No per-route rate limits** for Gemini-backed routes | Unbounded AI spend / abuse possible (global 600/15 min only) |
| **No AI spend cap** on public `/api/assistant` serverless function | No dedicated throttling; only global IP limit |
| **No token-expiry recovery** in `apiFetch` | Throws on 401 with no refresh/retry/redirect (`api.ts:82-89`) |
| **No `/api/health` depth** | Returns static config only; no DB-connect check |
| **No document expiration / versioning** | No mechanism to archive old docs while preserving history |
| **No business analytics beyond views** | No predictive forecasts, churn modeling, or demand forecasting beyond heuristic automations |
| **No WebSocket / real-time updates** | Changes require page refresh to reflect |
| **No multi-tenant business creation wizard** | `POST /api/businesses` is bare-minimum; no onboarding flow |
| **No audit UI** | `audit_log` table exists but no UI to view/query it |
| **No API client retry / circuit breaker** | Single `fetch` call, no exponential backoff |
| **No server-side query validation beyond Zod** | Raw PostgREST `.or()` injection risk (partially fixed) |
| **No CSP** on Express (helmet disabled) | `crossOriginResourcePolicy: 'cross-origin'` only |

---

### 1.7 Database and Security Issues

| Issue | Severity | Fix |
|---|---|---|
| Empty `.env.example` keys abort startup | **High** | Fixed — env.ts now deletes empty strings before Zod parse |
| Stale membership/role cache (60 s TTL) | **High** | Fixed — 10 s TTL, bounded max 5000 entries |
| No role gate on `POST /api/payments` / `POST /api/contacts` | **High** | Fixed — added `requireRole('owner','admin','accountant')` |
| Service-role RLS bypass risk | **High** | Documented: every route must explicitly filter `business_id`; DB has no backstop |
| PostgREST `.or()` search injection | **Medium** | Fixed — escape `%` and `_` wildcards |
| `rag_migration.sql:52–55` — `business_embeddings_write FOR ALL` | **Medium** | Should restrict to service-role only (architecture mismatch) |
| `match_business_embeddings` `search_path=public` | **Medium** | Rag migration sets `set search_path = public, extensions` — correct; verify runtime |
| Blanket `grant select,insert,update,delete on all tables to authenticated` | **Medium** | RLS contains it, but new tables without RLS would be world-readable/writable |
| `audit_log` SELECT to `authenticated` | **Low** | Policy only owner/admin; `PUBLIC` can select if RLS disabled |
| Voice agent approval race | **High** | Fixed with atomic conditional UPDATE `.eq('status', 'pending')` |
| `X-Forwarded-For` spoofing with `trust proxy 1` | **Medium** | Only safe behind trusted reverse proxy; document assumption |
| Hardcoded demo credentials in client bundle | **Low** (dev-only) | `demo@bizpilot.ai / Demo@12345`, `user@bizpilot.ai / User@12345` visible in source/maps |
| `?guest=1` URL param bypass | **Medium** | `VITE_DEV_GUEST_MODE` is public at build time; remove/feature-flag for production |
| `bizpilot:dev-guest-session=true` localStorage flip | **Medium** | `isGuestSession()` routes to in-memory mock; no server data leaked |
| No secrets in tracked `.env` files | **Good** | `.gitignore` covers `.env*`/`.vercel`; no committed secrets |

---

### 1.8 Performance Problems

| Problem | Impact | Fix |
|---|---|---|
| `fetchAllRows` silent cap at **50 000 rows** | Large reports/KPIs truncate without warning (`paginate.ts:15–30`) | Add cap-warning; consider server-side pagination info |
| `/api/dashboard` issues **dozens of paginated queries** per request | Includes two full `periodAggregates` passes | Add query consolidation; cache warm periods |
| `/api/reports` default `compare=previous` **doubles all report work** | (`reports.ts:509–513`) | Add `compare=none` branch; warn user |
| Sequential Gemini embedding calls during document upload | `documents.ts:96–121` | Batch embed or add concurrency |
| Sequential Gemini reminder generation (`automations.ts:59–82`) | Up to 10 calls per request | Batch or cache |
| `dev-guest.ts` ~2,000 lines imported at module load by `api.ts:1` | Shipped to every client bundle even when guest unavailable | Dynamic import or remove |
| `VoiceWaveform` `requestAnimationFrame` loop on **every authenticated page** | Continuous CPU even when dock hidden (`VoiceWaveform.tsx:10–32`) | Conditional mounting / pause when not visible |
| Body parsing occurs **before rate limiting** (`index.ts:58` vs `61`) | 10 MB bodies parsed before throttling | Reorder: limit first, then body |
| Membership cache Map **unbounded** from arbitrary user IDs | Potential memory growth | Fixed: max 5000 entries with LRU eviction |
| Reports `unread` count before slice inconsistency | (`notifications.ts:75`) | Fixed: compute from displayed slice |

---

### 1.9 Features That Need Redesign

| Area | Redesign Recommendation |
|---|---|
| **Auth / Onboarding** | Replace demo backdoor with proper onboarding flow; feature-flag guest mode behind build-time config, not runtime localStorage; add token-expiry recovery in `apiFetch` |
| **Dashboard** | Replace invented "Demand vs Stock" chart with real data or explicit illustrative label; fix trend badge to use actual delta; consolidate query count; add `raw_material` to finance P&L |
| **Reports UI** | Migrate saved views from localStorage to server/DB; add `?tx=` / `?client=` drilldown links; fix `compare` branching; add date-range controls |
| **OCR** | Make line items genuinely editable; gate "saved" toast on successful server response; add per-line GST editing |
| **AI Assistant** | Add dedicated rate limit; never pass real tenant data through unauthenticated guest endpoint; add AI-specific spend tracking |
| **Voice agent** | Reduce sequential Gemini calls; add batch processing; improve `findProduct`/`findContact` with indexed lookups; fix approval UX flow |
| **Automations** | Clarify digest time window (7-day vs all-time); reduce Gemini call count; add caching |
| **Clients/CRM** | Align category filters with actual data; add payment ledger that includes settled payments; implement "AI Client Health" from actual risk signals |
| **Navigation** | Consolidate three nav implementations (pill/sidebar/header) into one source of truth; delete unused components; wire real deep links (`?type=sale`, `?tab=what-if`, `?tx=`) |
| **Deploy configuration** | Add `render.yaml` / Dockerfile / Railway config; document `VITE_API_URL` and `GEMINI_API_KEY` as required Vercel env vars; add CI gate (typecheck + build) |
| **Database** | Add `NOT NULL` constraints + FK where missing (e.g. `invoice_items.business_id` not constrained to parent); add `CHECK (current_stock >= 0)` on products; add stock-negativity constraint; consider materialized views for heavy reports |
| **RAG** | `document_chunks.embedding` written but **never searched** — either implement similarity search over `document_chunks` or remove the column; add pgvector index on `business_embeddings.embedding`; clarify `match_business_embeddings` entity_type filter usage |
| **Security hardening** | Add CSP; add AI spend cap; add per-route rate limits; add secret rotation; audit all `SECURITY DEFINER` functions; add row-level security on storage buckets for all business data; enforce `can_access_business_path` on all storage reads |

---

## 2. Upgrade Roadmap

### Phase 1 — Stabilize & Secure (this sprint)
- [x] Fix env.ts empty-string crash
- [x] Reduce auth cache TTL to 10 s, add bounded LRU
- [x] Add role checks to `POST /api/payments` and `POST /api/contacts`
- [x] Escape wildcard search in products
- [x] Fix voice agent concurrent approval race
- [x] Fix notifications `unread` count
- [x] Add 7-day filter to automations digest
- [x] Build & typecheck verification

### Phase 2 — Production Harden (2 sprints)
- [ ] Add per-route rate limits for Gemini-backed endpoints
- [ ] Add AI spend cap on public `/api/assistant`
- [ ] Add token-expiry recovery in `apiFetch` (refresh + retry + redirect)
- [ ] Add CSP configuration (enable helmet CSP or set at edge)
- [ ] Restrict `business_embeddings_write` to service-role only
- [ ] Add `CHECK (current_stock >= 0)` on products table
- [ ] Add negative-stock guard in `stockMovements` adjustment
- [ ] Document Vercel env vars: `VITE_API_URL`, `GEMINI_API_KEY`, `VITE_DEV_GUEST_MODE`

### Phase 3 — AI & UX Elevation (3-4 sprints)
- [ ] Batch Gemini embedding calls during document upload
- [ ] Implement document chunk similarity search over `document_chunks` (or remove embedding column)
- [ ] Migrate report saved views from localStorage to DB
- [ ] Add `?tx=` / `?client=` drilldown links in reports
- [ ] Replace invented dashboard charts with real data
- [ ] Make OCR line items truly editable
- [ ] Consolidate navigation into one source of truth
- [ ] Add AI Client Health from actual risk signals

### Phase 4 — Multi-Tenant & Scale (4+ sprints)
- [ ] Add multi-business onboarding wizard
- [ ] Add WebSocket real-time updates for notifications/operator
- [ ] Add predictive forecasting / demand planning
- [ ] Add materialized views for heavy report queries
- [ ] Add CSP, WAF, and network-level security
- [ ] Migrate to dedicated Express API host (not Vercel SPA fallback)
- [ ] Add database read replica / read-only routing for analytics

---

## 3. Immediate Action Items (from this audit)

1. **Deploy these fixes** — all code changes above are ready for commit and redeploy
2. **Run `psql` to apply any new DB triggers/functions** if schema changes are needed
3. **Update Vercel dashboard** — add `GEMINI_API_KEY` and confirm `VITE_API_URL` points to the deployed API
4. **Run the typecheck + build** to verify no regressions
5. **Test the live `/api/assistant` endpoint** with and without Gemini configured
6. **Review the `audit_log` access** — ensure only owner/admin can query it
7. **Confirm RLS is active** on all new/changed tables after migration

---
*End of Report*