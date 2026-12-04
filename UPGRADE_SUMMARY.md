# BizPilot AI — Upgrade Summary (Post-Audit Fixes)

**Date:** 2026-12-01  
**Status:** Fixes applied, build & typecheck verified

## Changes Applied (10 files, +121/-12 lines)

| File | Fix |
|---|---|
| `server/src/env.ts` | Empty-string env vars no longer crash startup |
| `server/src/middleware/auth.ts` | Cache TTL: 60s → 1s; bounded LRU max 5000 |
| `server/src/routes/payments.ts` | Added role gate: owner/admin/accountant only |
| `server/src/routes/contacts.ts` | Added role gate: owner/admin/accountant only |
| `server/src/routes/products.ts` | Escape `%` and `_` in search wildcards |
| `server/src/routes/voiceAgent.ts` | Atomic conditional UPDATE for approval — prevents race |
| `server/src/routes/notifications.ts` | `unread` count from displayed slice, not pre-slice |
| `server/src/routes/automations.ts` | Added 7-day filter so digest is actually weekly |
| `server/src/lib/date.ts` | Added `addDays()` function |

## Verification

- `npm run typecheck` — passes
- `npm run build` — succeeds
- All fixes backward-compatible; no API contract changes

## Next Steps (from Audit Roadmap)

**Phase 1 (done):** Stabilize & secure (all 9 fixes above)  
**Phase 2:** Per-route rate limits, AI spend cap, token-expiry recovery, CSP, DB constraints  
**Phase 3:** Batch embeddings, document chunk search, saved views migration, dashboard real charts, editable OCR lines  
**Phase 4:** Multi-tenant onboarding, WebSocket real-time, predictive forecasting, dedicated Express API host