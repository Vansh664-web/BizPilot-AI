# BizPilot AI

**Tagline:** Your Business. Your Data. Your AI Growth Partner.

A production-grade SaaS business management and AI analytics platform tailored for Indian
wholesalers, distributors, small manufacturers, and shop owners.

---

## TECH STACK

- **Frontend:** React.js + TypeScript (Vite), Tailwind CSS, shadcn/ui, Lucide React icons, Recharts (for analytics).
- **Backend:** Node.js + Express (TypeScript) for secure APIs, business logic, and Gemini AI integration.
- **Database & Auth:** Supabase (PostgreSQL + Supabase Auth + Storage).
- **AI:** Google Gemini API (`@google/genai` SDK) — STRICTLY server-side only.
- **Utilities:** Tesseract.js (OCR), jsPDF (PDF export), SheetJS / xlsx (Excel export).

## CORE RULES

1. **Currency & Formatting:** Use Indian Rupees (₹) formatted in the Indian numbering system
   (e.g., ₹1,25,000) everywhere.
2. **Security:** Never expose `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in the frontend.
   Enforce Row Level Security (RLS) on all Supabase tables scoped to `business_id` / `user_id`.
3. **Design Aesthetic:** Clean, modern fintech/SaaS UI (inspired by Stripe, Linear, and modern
   Dribbble dashboards). Use crisp white/slate cards, subtle borders, clear typography, semantic
   status badges (green for profit/in-stock, amber for low-stock/pending, red for loss/overdue),
   and full mobile responsiveness.
4. **Real-World Business Logic:** Accurately calculate Gross Profit, Net Profit (accounting for
   overhead/transportation), COGS (Cost of Goods Sold), stock levels, and outstanding
   receivables/payables.
