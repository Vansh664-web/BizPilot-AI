# Startup research — BizPilot AI

**Date:** 2026-12-11 · **Method:** official pricing pages and the IBEF MSME industry page fetched directly on this date (see Sources). Every number below is quoted from a fetched page; anything else is explicitly labelled a hypothesis or an assumption. No search-result snippets were trusted.

---

## 1. Market context (verified)

| Fact | Value | Source |
|---|---|---|
| MSMEs registered on Udyam + Udyam Assist | **7.83 crore** (Mar 2026) | IBEF |
| MSME share of GDP | **31.10%** | IBEF |
| MSME share of exports | **48.58%** | IBEF |
| Livelihoods supported | **~32.80 crore people** | IBEF |
| Micro enterprises among registered MSMEs | **99.31%** | IBEF |
| Registered mix | Trading **42.89%**, services **36.22%**, manufacturing **20.90%** | IBEF |

**Read:** BizPilot's buyer is the trading + services majority of a very large, mostly micro base. That base is huge but price-sensitive; the paying customer is more likely an established shop/wholesaler than the smallest micro seller.

## 2. Customer segments

| Segment | What they feel daily | BizPilot fit |
|---|---|---|
| Kirana / retail shop | Billing speed, stockouts, udhaar | Strong: billing, stock alerts, receivables |
| Wholesaler / distributor | Party ledgers, overdue payments, margins | Strongest: receivables ageing, profit by category |
| Small manufacturer | Purchase cost, BOM-ish stock, GST | Medium: inventory + expenses; no BOM module yet |
| Service business | Invoicing, expenses | Medium: GST invoices, no time/project billing yet |

## 3. Competitive landscape (verified prices, fetched 2026-12-11)

| Product | Verified price points | What its page emphasises |
|---|---|---|
| **myBillBook** | Diamond **₹291/mo** billed yearly (₹3,490/yr) · Platinum **₹333/mo** (₹3,990/yr) · Enterprise **₹570/mo** · FAQ: basic from **₹349/mo** · up to 20% annual discount | GST billing, inventory |
| **Zoho Books (India)** | Free plan · Standard **₹749/mo** billed annually (**₹899** monthly) · Professional **₹1,499** (**₹1,799**) · Premium **₹2,999** (**₹3,599**) · Elite **₹4,999** (**₹5,999**) | Full accounting, GST filing, e-invoicing, inventory, AI in accounting |
| **Vyapar** | Free trial. Its public pricing page served **USD** Gold **$99.99/yr** at fetch time; the INR list price was not in the fetched HTML, so no INR figure is claimed here. | GST billing, e-invoice, POS, inventory, OCR |
| **TallyPrime** | Incumbent desktop accounting. The purchase pages fetched expose subscription management but **no public price**, so none is claimed. | Desktop accounting + GST |

Other names in the category (Khatabook, Busy, Marg) were not priced in this pass and are noted as competitors, not compared.

### BizPilot's own list price (from `client/src/components/landing/pricing.tsx`)

| Plan | Monthly | Yearly | Where it lands |
|---|---|---|---|
| Free | ₹0 | — | Demo/exploration |
| Starter | ₹299 | ₹2,999 | Below myBillBook's ₹349 entry |
| Professional | ₹699 | ₹6,999 | Just under Zoho Standard ₹749, with AI included |
| Business | ₹1,499 | ₹14,999 | Around Zoho Professional ₹1,499 |

Prices exclude 18% GST.

## 4. Positioning

**BizPilot AI = AI-native business OS for Indian trade.** Not another ledger: billing + stock + receivables + profit, with an assistant, OCR, what-if simulation and an operator that tells the owner what to do today.

What the comparison suggests:

1. **Price is already competitive** at the entry and mid tiers; do not race to the bottom against free tools.
2. **AI is the differentiator, but it has a marginal cost.** Every AI call spends money against a ₹299–₹699 ARPU, so quotas and a clear AI-usage policy matter from day one.
3. **Demo-first is unusual here.** Competitors push free trials gated by signup; an open demo with realistic data is an acquisition lever worth measuring.
4. **Trust beats features.** A business puts real money data in. "Export anytime", per-business isolation, security page and clear data-deletion terms are sales assets, not footnotes.
5. **SEO tooling is how this category acquires users.** Competitors publish free GST calculators and invoice generators; BizPilot already has five SEO pages (`gst-billing`, `inventory-wholesalers`, `profit-tracking`, `receivables-distributors`, `ai-dashboard-india`).

## 5. Illustrative sizing (assumptions, NOT a market estimate)

Scenario arithmetic only: if `X%` of the 7.83 crore registered MSMEs paid ₹3,000/year, revenue would be:

| Paying share (assumption) | Paying businesses | Annual revenue at ₹3,000 ARPU |
|---|---|---|
| 0.1% | 78,300 | ₹23.5 crore |
| 0.5% | 3,91,500 | ₹117.5 crore |
| 1% | 7,83,000 | ₹235 crore |

These are ceilings for a thought experiment, not forecasts: most registered MSMEs are micro, many are not GST-registered, and willingness to pay is unproven.

## 6. Go-to-market experiments (cheap, measurable)

| # | Experiment | Metric that decides it |
|---|---|---|
| E1 | Demo-first funnel: keep "Open free demo" as the primary CTA | Demo → signup rate over 2 weeks |
| E2 | Free GST invoice generator as an SEO lead magnet | Organic visits → demo starts |
| E3 | WhatsApp invoice + payment reminder loop (UPI/WhatsApp helpers already exist server-side) | Invoices shared per active business |
| E4 | CA / distributor referral codes | Referred activations and retained % |
| E5 | Segment landing pages already shipped | Signup rate per page |
| E6 | Starter price test ₹299 vs ₹349 (only once traffic is sufficient) | Trial → paid conversion |

Define activation before running any of these: **first real invoice created**, not signup.

## 7. Risks

- **Incumbent distribution and brand trust** (Tally, Zoho, myBillBook) versus a new name.
- **Data trust**: owners need proof their numbers are private, backed up and exportable.
- **AI unit economics**: Gemini cost per active user against a low ARPU.
- **Compliance accuracy**: GST splits, e-invoice, filing reports must be right every time.
- **Support language and hours**: traders expect WhatsApp-level responsiveness.
- **Free anchors**: Khatabook and others train the market to expect zero price.
- **Platform concentration**: Supabase/Vercel dependencies.

## 8. Open questions worth interviewing 5 owners about

1. What do you use today for bills, stock and udhaar, and what breaks first?
2. What would you never put into a cloud app?
3. Which one report would you pay for?
4. What did the last software you tried do that made you stop?
5. Would you pay ₹300/month for this, and what would have to be true first?

## Sources (fetched 2026-12-11)

- IBEF, *MSME Industry in India* — https://www.ibef.org/industry/msme
- myBillBook, *Pricing Plans* — https://mybillbook.in/pricing-plans
- Zoho Books India, *Pricing* — https://www.zoho.com/in/books/pricing/
- Vyapar, *Pricing* and homepage — https://vyaparapp.in/pricing · https://vyaparapp.in/
- TallyPrime purchase pages — https://tallysolutions.com/purchase/ · https://tallysolutions.com/purchase/tallyprime/
