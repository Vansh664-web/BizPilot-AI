# Schema verification — Phases 0 & 2

`supabase/schema.sql` was applied and exercised against a throwaway PostgreSQL 18 cluster with
stubbed Supabase roles (`anon`, `authenticated`, `service_role`) and `auth.uid()`. The goal was to
prove the accounting math and tenant isolation before any UI exists.

## Reproduce

Apply to any Postgres 15+ database that has Supabase's `auth` schema:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql
```

The file is idempotent — running it twice is safe.

## Tested scenarios and results

| Scenario | Expected | Result |
|---|---|---|
| Opening stock: 100 units @ ₹100 | stock 100, avg cost 100 | ✅ |
| Invoice 10 × ₹150, 10% discount, 18% GST (intra-state) | taxable ₹1,350; CGST ₹121.50; SGST ₹121.50; total ₹1,593 | ✅ |
| COGS snapshot on the sale line | ₹100 / unit, captured by trigger | ✅ |
| Stock after a sent invoice | 90 units | ✅ |
| Gross profit for the invoice | net sales ₹1,350 − COGS ₹1,000 = ₹350 (25.93%) | ✅ |
| Partial receipt ₹1,000 | paid ₹1,000, balance ₹593, status `partial` | ✅ |
| Final receipt ₹593 | paid ₹1,593, balance ₹0, status `paid` | ✅ |
| Purchase 50 @ ₹120, 18% GST | total ₹7,080; stock 140; moving avg ₹107.1429 | ✅ |
| GST summary for the month | output ₹243; input ₹1,080 | ✅ |
| Cancelling the invoice | stock returns to 150 at the restored cost | ✅ |
| Tenant A reading tenant B's parties | 0 rows | ✅ |
| Tenant A inserting into tenant B | RLS violation | ✅ |
| Deleting a sent invoice | blocked; cancel instead | ✅ |
| Append-only payments | UPDATE/DELETE rejected by trigger | ✅ |
| Document numbering | `INV/2026-27/0001`, `PUR/2026-27/0001` | ✅ |

## Invariants the database now enforces

1. `products.stock_qty` and `products.avg_cost` are caches maintained by a trigger on
   `stock_movements`; they cannot drift from the ledger.
2. Stock effects for sales/purchases are derived from line items **and** document status, and only
   the delta is posted. Editing lines, changing status, or cancelling never double-counts.
3. Invoice/purchase totals are always recomputed from line items — client-submitted totals are
   irrelevant.
4. Payments are allocated to a document and immediately update `amount_paid`, `balance` and status.
5. `unit_cost` is snapshotted on each sale line, so historical margins do not move when purchase
   prices change.
6. Draft and cancelled documents have zero stock effect.
7. Committed documents cannot be deleted (they must be cancelled), so ledgers stay auditable.

## Phase 2 — renamed and re-verified on PostgreSQL 18.6

Same file, reconciled to the product's vocabulary. Re-applied to a fresh DB and re-run:

- `parties` → `contacts` (canonical table; enum `party_type` → `contact_type`)
- `stock_qty` → `products.current_stock`, `reorder_level` → `products.min_stock_alert`
- `ai_messages` → `ai_chat_history`
- `businesses.business_type` (`shop`, `wholesaler`, `manufacturer`, `distributor`, `other`) for onboarding
- `expenses.category` now includes `electricity`, `raw_material`, `other`
- New read-only views: `public.transactions` (union of `invoices`+`purchases`),
  `public.transaction_items` (union of `invoice_items`+`purchase_items`)
- All accounting scenarios above still pass: totals, COGS snapshot, stock moves, GST month, RLS
  isolation, deletion guards, numbering — verified against PostgreSQL 18.6 (system + temp cluster).

Re-run any time with `psql -v ON_ERROR_STOP=1 -f supabase/schema.sql` — safe to repeat.
