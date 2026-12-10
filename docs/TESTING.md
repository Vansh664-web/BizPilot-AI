# Testing

**Runner:** [Vitest](https://vitest.dev) at the workspace root. Config: `vitest.config.mts`.

```bash
npm test          # run once
npm run test:watch
```

## What is covered

| File | Area |
|---|---|
| `server/src/lib/money.test.ts` | Paise rounding, CGST/SGST/IGST split invariants, line totals, gross/net margin, moving-average cost |
| `server/src/lib/date.test.ts` | Local ISO dates, IST day bounds, day arithmetic across month/year/leap edges, fiscal year |
| `server/src/lib/upi.test.ts` | UPI intent URLs and WhatsApp reminder encoding |
| `client/src/lib/format.test.ts` | INR formatting, compact k/L/Cr, NaN safety, pct/qty, date and fiscal-year labels |

## Conventions

- Test pure logic (money, dates, formatting, parsers) first; it is fast and catches real regressions.
- Keep the Indian business rules explicit in the test name: GST split, April–March fiscal year, `₹1,25,000` grouping.
- Never assert on the machine's timezone: use UTC-stable helpers or explicit offsets.
- Run `npm test` together with `npm run typecheck` before calling a change done.

## Not covered yet

React component/DOM tests, API route integration tests (they need Supabase), and end-to-end browser flows. The current browser checks are the Puppeteer scripts under `/tmp/opencode/shots` plus the screenshots in `audit/screens`.
