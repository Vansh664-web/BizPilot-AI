# Phase 1 Audit — BizPilot AI

**Date:** 2026-12-09
**Repo:** `Vansh664-web/BizPilot-AI` · HEAD `ea69543` (`master`)
**Live:** https://bizpilot-ai-psi-three.vercel.app
**Supabase project:** `iykagwtokopgeawgruuk` (read-only inspection)

## Method

Source inspection of `client/`, `server/`, `api/`, `supabase/`; read-only SQL against the live
Supabase project; headless-browser route sweep (28 routes); `npm run typecheck`; `npm run build`;
`npm audit`; masked secret scans. Existing `AUDIT_REPORT.md` (2026-12-01) was treated as
documentation to verify, not as evidence. **No source changes were made in this audit.**

## Verified baseline

- `npm run typecheck` (server + client) passes; `npm run build` passes.
- 28 routes render with 0 blank pages and 0 uncaught exceptions; only the catch-all shows 404.
- Production `/api/health` returns 200.
- Tracked sources contain 0 scanned secrets (181 files, masked scan); `.env*` and `.vercel` are
  gitignored and untracked.
- Live DB: 21 tables, RLS enabled on all 21, 36 policies, HNSW vector index, append-only triggers
  on `payments`, `stock_movements`, `audit_log`, `ai_chat_history`.

---

## Critical / High

### Money and data correctness

1. **Purchase stock counted twice; landed cost and average cost wrong.**
   Live DB triggers (`fn_purchase_items_stock` -> `fn_sync_purchase_stock` -> `fn_apply_stock_movement`)
   already add purchase quantity and recompute `avg_cost`. App code then adds stock again
   (`server/src/routes/transactions.ts:407-425`, commit `2bf625f`). `landed_unit_cost` was set from
   `computed.cogs / qty`, i.e. current `avg_cost`, not the purchase rate (`transactions.ts:404`,
   `money.ts:59-77`).

2. **Non-atomic writes with unchecked item inserts.**
   Sale/purchase parents and items are separate statements; `invoice_items` / `purchase_items`
   errors are unchecked (`transactions.ts:323-344`, `385-406`), so a document can persist with zero
   lines while returning 201. Same pattern in `voiceAgent.ts`, `ocr.ts:107-143`,
   `aiOperator.ts:926-970`, `1026-1068`.

3. **Payment ledger inconsistencies.**
   Initial `paid_amount` creates no `payments` row, while `fn_apply_payment` later recomputes
   `amount_paid` only from payment rows, losing the earlier amount. FIFO allocation is
   read-then-insert without locks; partial multi-row inserts cannot be reversed (append-only).

4. **No IGST, ever.**
   `computeLine(..., false)` is hardcoded in transactions, voice, OCR, AI Operator and demo
   (`money.ts:59-77`). `place_of_supply`, party/business state and `igst_*` columns are unused.
   Printed and PDF invoices show `CGST = SGST = tax_total/2`, `IGST = 0`
   (`transactions.tsx:823-825`, `invoice-pdf.ts:168-176`).

5. **Rounding mismatch.**
   App totals use paise (`round2`); DB recalc rounds document `total` to the rupee
   (`money.ts:1-10`, `schema.sql:707-777`) → balance/status can disagree.

6. **Order-level discount accepted but ignored.**
   `createSchema.discount` is never used; the UI exposes a discount field.

7. **Approval races.**
   `ai_operations` approve and voice confirm read-then-update without a conditional claim
   (`aiOperator.ts:1093-1139`, `voiceAgent.ts:631-712`); `GET /api/ai/operator` mutates rows.

### Security and isolation

8. **Tenant isolation is app-enforced only; two DB backstops are missing.**
   All API queries use the service-role client (RLS bypassed). Live `SECURITY DEFINER` functions
   `fn_apply_stock_movement` / `fn_apply_payment` do not verify the referenced product/invoice
   belongs to the caller's business. `business_embeddings_write` allows any member (including
   staff) to write. `anon` and `authenticated` hold `TRUNCATE` on all 21 tables; `authenticated`
   holds full DML on 19. RLS is enabled but not forced.

9. **Guest mode reachable in production.**
   `isGuestSession()` only checks a localStorage key; `isGuestModeAvailable()` is not consulted by
   `apiFetch` (`client/src/lib/api.ts:51`, `dev-guest.ts:77-86`).

10. **Unauthenticated public AI endpoints.**
    `POST /api/assistant` (and Vercel `api/assistant`) accept client-supplied context; public
    `/api/ai/voice-tts`. Only a global in-memory per-IP limit, no AI spend cap, no timeouts on most
    Gemini calls.

11. **Cross-tenant count leak.**
    `GET /api/ai/rag-status` queries `business_embeddings` without `.eq('business_id')` while using
    the service role (`server/src/routes/ai.ts:363-379`).

12. **CORS allows any `*.vercel.app` origin with credentials** (`server/src/index.ts:55-66`);
    rejected origins surface as 500. No CSP/HSTS/X-Frame-Options beyond two headers (`vercel.json`).

### Schema

13. **Fresh DB migration fails.**
    `public.ai_actions` references `public.ai_action_kind`, which is never created
    (`supabase/schema.sql:446-458`).

14. **Repo SQL drifts from live DB.**
    Repo declares `accounts`, `documents`, `ai_actions` (absent live); live has
    `business_documents`, `document_chunks`, `business_embeddings` (in `rag_migration.sql`).
    `accounts`, `documents` and `ai_actions` are unused by app code (`documentsRouter` uses
    `business_documents`).

15. **Missing tenant-consistent composite FKs.**
    `invoice_items`, `purchase_items`, `payments`, `stock_movements` and embeddings pin only `id`,
    not `(business_id, id)`.

16. **Missing DB checks.**
    `payments.amount <> 0` allows negative amounts; no requirement that a payment has a target;
    `products.current_stock` can go negative; `ai_chat_history` has no per-user policy.

---

## Medium

- `PATCH /api/products/:id` resets fields to defaults because `.partial()` keeps `.default()` in
  Zod v4 (`server/src/routes/products.ts:12-25`, `139-188`).
- `DELETE /api/ai/history` cannot succeed against the append-only trigger on `ai_chat_history`.
- `/app/settings` requests `GET /api/business_members`, which has no server route → 404 (the only
  runtime console/network error across 28 routes; `client/src/pages/settings.tsx:89`).
- `indexAsync` guard is wrong: `if (!isRagConfigured || …)` tests the function object instead of
  calling it (`ragService.ts:263`).
- Upload limits conflict: documents/voice allow 15 MB base64 vs Express 10 MB body limit; OCR
  parses only images though documents accepts PDFs.
- Body-too-large becomes 500, not 413 (error handler ignores `err.status`/`err.type`).
- Report correctness: sales register includes draft/cancelled invoices; P&L category filter does
  not change KPIs/net; aging ignores date range/comparison; weekly digest has no expense date
  filter; dashboard and `/expenses/finance` differ on `raw_material`.
- Freight inward is in purchase `total` but not inventory landed cost; `freightIn` is returned but
  not deducted in Finance net profit.
- `npm audit`: 2 high — `xlsx@0.18.5` (Prototype Pollution + ReDoS; no npm fix) used by client and
  server; `dompurify <3.5.0` (transitive via `jspdf`; fix available).
- No per-route AI rate limits and no shared limiter store; no Gemini timeouts except TTS.
- `VITE_GEMINI_KEY` is referenced for a RAG badge (`dev-guest.ts:2069`) but undocumented; any
  Gemini key must never be `VITE_`-prefixed (none is configured now; none found in tracked files
  or `client/dist`).

## Mock data in production screens

- `auth-shell.tsx` (sign-in/sign-up): hardcoded "Monthly revenue ₹12,45,000", "1,284 invoices",
  "98.6% payments on time", "Trusted by 2,400+ Indian businesses", "RLS on every table"
  (`client/src/pages/auth/auth-shell.tsx:10-30`, `148-151`).
- `POST /api/demo/data` seeds synthetic data in any business with no invoices, with no production
  gate (`server/src/routes/demo.ts:183-195`); seeded paid/partial invoices have no `payments`.
- Guest workspace (`dev-guest.ts`) is in-memory fake data, reachable in production via localStorage
  (finding 9).
- `ModulePlaceholder` shows fake "Database schema Verified / RLS policies Verified" statuses
  (`client/src/pages/module-placeholder.tsx`) — currently not routed.
- `client/src/lib/import.ts`: `confirmImport` always shows success without calling an API (stub,
  no callers found).

## Duplicate / dead code

- Overlapping pending-action systems: `ai_actions` (repo only, unused), `ai_operations` (used),
  `voice_pending_actions` (used).
- `documents` (unused) duplicates `business_documents` (used).
- No references outside their own files (reference scan only): `AIAssistantPanel`,
  `ModulePlaceholder`, `ThemeToggle`, `SetupDialog`, `SetupChecklist`, `ArcGauge`, `BarSparkline`,
  `VoiceCommandCenterCard`, `DataTable`, `EmptyState`, `TableCaption`.
- `app-config.ts` `ACTIVE_BUSINESS` / `ACTIVE_USER` placeholders ("Guest / Not signed in").

## Unused dependencies

- Client: `date-fns`. Server: `multer`, `tesseract.js` (+ `@types/multer`). Type packages are
  consumed implicitly by `tsc` and are not unused.

## Missing functionality / incomplete modules

No invoice/purchase edit-cancel-delete API, no payment read/reversal, no contact update/delete, no
expense edit/delete, no team management API (hence the 404), no billing/checkout, no server-side
exports, no tests at all (CI runs typecheck + build only), no IGST, no stock non-negative guard,
`accounts` (bank/cash tracking) unused, payment mode hidden in the expense table, no
profit-by-customer, no expense approval, no DB roles beyond owner/admin/accountant/staff.

## Environment and deployment

- Client: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`/`_ANON_KEY`, `VITE_API_URL`,
  `VITE_DEV_GUEST_MODE`.
- Server: `NODE_ENV`, `PORT`, `CLIENT_ORIGIN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` (+ `PUBLISHABLE`/`SECRET` aliases), `DATABASE_URL`, `GEMINI_API_KEY`,
  `GEMINI_MODEL`, `APP_NAME`.
- Vercel: static SPA + `api/[...path]` (Express) + `api/assistant`; SPA rewrites; asset caching.
  Production `/api/health` reports `"env":"development"` → `NODE_ENV` is not `production` on
  Vercel, so production-only guards do not run.
- GitHub Actions: `ci.yml` (typecheck + build) and `deploy.yml` (Vercel production deploy on push
  to `master`).

## Git and Rust

- Tree clean except untracked `rust/`: a `bizpilot-api` Axum workspace with only `GET /api/health`,
  binding `0.0.0.0:3001` (conflicts with Express), permissive CORS, no auth/DB/validation/tests, no
  CI, not wired into Vercel or `package.json`. `rustc`/`cargo` are not installed here, so it was not
  compiled. `.gitignore` lacks `target/`, so `git add -A` would commit build artifacts.
- Rust is not in production.

## Not verified

Real authenticated multi-tenant flows (no test user), live Gemini responses, end-to-end
payment/stock mutations on real data, adversarial RLS tests, OCR/PDF upload round-trips, GitHub
Actions run status, Rust compilation.

## Suggested fix order

1. Purchase double-stock + landed cost
2. Atomic invoice/purchase/payment creation with checked errors
3. Payment ledger single source of truth + locks
4. Inter-state GST + rounding parity
5. Tenant-checking DB functions, embeddings write policy, revoke anon TRUNCATE
6. `ai_action_kind`, schema drift reconciliation, composite FKs
7. Guest gate, CORS, rag-status leak, public AI limits
8. Products PATCH, `business_members` route, append-only history delete
9. Auth-shell claims, demo gating
10. Tests before Rust parity
