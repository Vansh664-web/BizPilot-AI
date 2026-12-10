/**
 * DEVELOPER GUEST MODE — local, in-memory demo workspace.
 *
 * Available only in a Vite dev build on localhost/127.0.0.1, or when
 * VITE_DEV_GUEST_MODE=true is explicitly set. It never ships in a production
 * build and never touches real tenant data. Guest writes live in memory and
 * reset on refresh — that is intentional for a preview environment.
 */

import { inr, round2 } from './format';

const GUEST_KEY = 'bizpilot:dev-guest-session';
const GUEST_ACCOUNT_KEY = 'bizpilot:dev-guest-account';

type GuestAccountType = 'demo' | 'user';

const GUEST_PROFILES: Record<GuestAccountType, {
  userId: string;
  businessId: string;
  email: string;
  fullName: string;
  business: { id: string; name: string; business_type: string; currency: string; gstin: string; state: string; created_at: string };
}> = {
  demo: {
    userId: '00000000-0000-4000-8000-000000000001',
    businessId: '00000000-0000-4000-8000-000000000002',
    email: 'demo@bizpilot.ai',
    fullName: 'Demo User',
    business: {
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Sharma Traders (Demo)',
      business_type: 'distributor',
      currency: 'INR',
      gstin: '07ABCDE1234F1Z5',
      state: 'Delhi',
      created_at: '2025-04-01T00:00:00.000Z',
    },
  },
  user: {
    userId: '00000000-0000-4000-8000-000000000011',
    businessId: '00000000-0000-4000-8000-000000000012',
    email: 'user@bizpilot.ai',
    fullName: 'Business User',
    business: {
      id: '00000000-0000-4000-8000-000000000012',
      name: 'My Business (User Workspace)',
      business_type: 'retailer',
      currency: 'INR',
      gstin: '07ABCDE1234F1Z5',
      state: 'Delhi',
      created_at: '2025-04-01T00:00:00.000Z',
    },
  },
};

export function getActiveGuestAccount(): GuestAccountType {
  try {
    const v = window.localStorage.getItem(GUEST_ACCOUNT_KEY);
    return v === 'user' ? 'user' : 'demo';
  } catch {
    return 'demo';
  }
}

export function setActiveGuestAccount(account: GuestAccountType): void {
  try { window.localStorage.setItem(GUEST_ACCOUNT_KEY, account); } catch { /* ignore */ }
}

function activeGuestProfile() {
  return GUEST_PROFILES[getActiveGuestAccount()];
}

export const GUEST_USER_ID = GUEST_PROFILES.demo.userId;
export const GUEST_BUSINESS_ID = GUEST_PROFILES.demo.businessId;
export const GUEST_BUSINESS = GUEST_PROFILES.demo.business;

export function isGuestModeAvailable(): boolean {
  if (import.meta.env.PROD && import.meta.env.VITE_DEV_GUEST_MODE !== 'true') return false;
  if (import.meta.env.VITE_DEV_GUEST_MODE === 'true') return true;
  const host = typeof window === 'undefined' ? '' : window.location.hostname;
  return import.meta.env.DEV && (host === 'localhost' || host === '127.0.0.1' || host === '::1');
}

export function isGuestSession(): boolean {
  try {
    return window.localStorage.getItem(GUEST_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setGuestSession(enabled: boolean): void {
  try {
    if (enabled) window.localStorage.setItem(GUEST_KEY, 'true');
    else {
      window.localStorage.removeItem(GUEST_KEY);
      window.localStorage.removeItem(GUEST_ACCOUNT_KEY);
    }
  } catch {
    // Storage can be blocked; guest mode still works for this tab.
  }
}

/** Minimal Session-shaped object used only by the guest UI. */
export function guestSession() {
  const profile = activeGuestProfile();
  return {
    access_token: 'dev-guest-token',
    token_type: 'bearer',
    expires_in: 3600,
    refresh_token: 'dev-guest-refresh',
    user: {
      id: profile.userId,
      aud: 'authenticated',
      role: 'authenticated',
      email: profile.email,
      app_metadata: {},
      user_metadata: { full_name: profile.fullName },
      created_at: new Date().toISOString(),
    },
  };
}

export function getGuestBusiness() {
  return activeGuestProfile().business;
}

// ---------------------------------------------------------------------------
// In-memory data
// ---------------------------------------------------------------------------

interface Product {
  id: string;
  business_id: string;
  name: string;
  sku: string;
  category: string;
  hsn_code: string;
  unit: string;
  purchase_price: number;
  selling_price: number;
  gst_rate: number;
  min_stock_alert: number;
  current_stock: number;
  avg_cost: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface Contact {
  id: string;
  type: 'customer' | 'supplier';
  name: string;
  phone: string | null;
  whatsapp?: string | null;
  email: string | null;
  gstin: string | null;
  state: string | null;
  billing_address: string | null;
  credit_limit: number;
  created_at: string;
}

interface DocItem {
  id: string;
  product_id: string;
  product_name: string;
  qty: number;
  rate: number;
  taxable_value: number;
  line_total: number;
  unit_cost: number;
  gst_rate: number;
}

interface Doc {
  id: string;
  type: 'sale' | 'purchase';
  invoice_number: string;
  contact_id: string;
  contact_name: string;
  date: string;
  due_date: string;
  status: string;
  taxable_total: number;
  tax_total: number;
  total: number;
  amount_paid: number;
  balance: number;
  items: DocItem[];
  notes: string | null;
  created_at: string;
}

interface Expense {
  id: string;
  category: string;
  amount: number;
  vendor: string | null;
  expense_date: string;
  payment_mode: string;
  notes: string | null;
  created_at: string;
}

interface Movement {
  id: string;
  product_id: string;
  type: string;
  qty: number;
  unit_cost: number;
  note: string | null;
  created_at: string;
}

const uid = (() => {
  let n = 0;
  return (prefix: string) => `${prefix}-${String(++n).padStart(4, '0')}`;
})();

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isoDaysAhead(days: number): string {
  return isoDaysAgo(-days);
}

/** ISO date for a given day of a calendar month, N months before this one. */
function isoMonthDay(monthsAgo: number, day: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const PRODUCT_SEED = [
  ['Premium Basmati Rice 5kg', 'RICE-5KG', 'Grains & Pulses', 420, 560, 5, 140, 155],
  ['Toor Dal 1kg', 'DAL-TOOR', 'Grains & Pulses', 148, 195, 5, 220, 235],
  ['Masoor Dal 1kg', 'DAL-MASOOR', 'Grains & Pulses', 132, 178, 5, 180, 40],
  ['Fortune Sunflower Oil 1L', 'OIL-SUN-1L', 'Edible Oils', 132, 168, 5, 160, 30],
  ['Groundnut Oil 5L', 'OIL-GND-5L', 'Edible Oils', 690, 840, 5, 60, 70],
  ['Aashirvaad Atta 10kg', 'ATTA-10KG', 'Flour & Grains', 390, 480, 5, 90, 15],
  ['Sugar 1kg', 'SUGAR-1KG', 'Staples', 46, 62, 5, 300, 50],
  ['Tata Salt 1kg', 'SALT-1KG', 'Staples', 28, 42, 5, 400, 60],
  ['Packaging Tape 100m', 'TAPE-100', 'Packaging', 62, 130, 18, 120, 20],
  ['Corrugated Box Medium', 'BOX-MED', 'Packaging', 38, 75, 18, 250, 40],
  ['Stretch Film Roll', 'FILM-ROLL', 'Packaging', 71, 143, 18, 80, 15],
  ['Jute Bag 20kg', 'JUTE-20', 'Packaging', 58, 116, 5, 150, 25],
] as const;

const CUSTOMER_NAMES = [
  'Ravi Kirana Store', 'Alfa Traders', 'Beta Wholesale', 'Gamma Superstore',
  'Delta Depots', 'Epsilon Textiles', 'Zeta Importers', 'Iota Provision Store',
];
// Keep the demo mostly healthy: only these three clients show deep overdue dues.
const DEMO_CHURN_CUSTOMERS = new Set(['cust-002', 'cust-006', 'cust-007']);
const SUPPLIER_NAMES = [
  'Sunrise Packaging Works', 'Bharat Plastics Pvt Ltd', 'Delta Textiles', 'Omega Traders',
];

const EXPENSE_SEED: Array<[string, number, number, string]> = [
  ['rent', 14500, 2, 'Shop rent'],
  ['salary', 38500, 5, 'Staff wages'],
  ['electricity', 6820, 8, 'MSEB bill'],
  ['transport', 9210, 11, 'Delivery lorry'],
  ['packaging', 6250, 14, 'Boxes and tape'],
  ['marketing', 5180, 17, 'Local ads'],
  ['utilities', 3240, 20, 'Water and internet'],
  ['maintenance', 2870, 23, 'Godown repair'],
];

interface OperatorArtifact {
  id?: string;
  kind: 'purchase_order' | 'draft_invoice' | 'message';
  label: string;
  number?: string | null;
  amount?: number;
  body?: string;
  phone?: string | null;
  href?: string | null;
  meta?: Record<string, unknown>;
}

interface OperatorOperation {
  id: string;
  kind: 'restock_purchase' | 'payment_followups' | 'replenishment_invoices';
  status: 'pending' | 'approved' | 'rejected';
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  summary: string;
  reason: string;
  impactAmount: number;
  confidence: number;
  payload: Record<string, any>;
  preparedDocs: OperatorArtifact[];
  createdAt: string;
  approvedAt?: string | null;
}

interface Store {
  products: Product[];
  contacts: Contact[];
  docs: Doc[];
  expenses: Expense[];
  movements: Movement[];
  chat: Array<{ id: string; role: 'user' | 'assistant'; content: string; created_at: string }>;
  operations: OperatorOperation[];
  seq: number;
}

function makeStore(): Store {
  const products: Product[] = PRODUCT_SEED.map((p, i) => ({
    id: `prod-${String(i + 1).padStart(3, '0')}`,
    business_id: getGuestBusiness().id,
    name: p[0],
    sku: p[1],
    category: p[2],
    hsn_code: '100190',
    unit: 'pcs',
    purchase_price: p[3],
    selling_price: p[4],
    gst_rate: p[5],
    min_stock_alert: p[7],
    current_stock: p[6],
    avg_cost: round2(p[3] * 1.02),
    is_active: true,
    created_at: isoDaysAgo(180),
    updated_at: isoDaysAgo(1),
  }));

  const contacts: Contact[] = [
    ...CUSTOMER_NAMES.map((name, i) => ({
      id: `cust-${String(i + 1).padStart(3, '0')}`,
      type: 'customer' as const,
      name,
      phone: `98${String(10000000 + i * 111111).slice(0, 8)}`,
      email: null,
      gstin: null,
      state: 'Delhi',
      billing_address: null,
      credit_limit: 50000,
      created_at: isoDaysAgo(180),
    })),
    ...SUPPLIER_NAMES.map((name, i) => ({
      id: `supp-${String(i + 1).padStart(3, '0')}`,
      type: 'supplier' as const,
      name,
      phone: `99${String(20000000 + i * 111111).slice(0, 8)}`,
      email: null,
      gstin: null,
      state: 'Maharashtra',
      billing_address: null,
      credit_limit: 100000,
      created_at: isoDaysAgo(180),
    })),
  ];

  const docs: Doc[] = [];
  const movements: Movement[] = [];
  const salesContacts = contacts.filter(
    (c) => c.type === 'customer' && !DEMO_CHURN_CUSTOMERS.has(c.id),
  );
  const suppliers = contacts.filter((c) => c.type === 'supplier');
  let docSeq = 0;

  const pushDoc = (args: {
    type: Doc['type'];
    dayAgo: number;
    contact: Contact;
    lines: Array<{ product: Product; qty: number; rate: number }>;
    dueInDays: number;
    paidRatio: number;
  }) => {
    const taxableTotal = round2(
      args.lines.reduce((sum, l) => sum + l.qty * l.rate, 0),
    );
    const taxTotal = round2(
      args.lines.reduce(
        (sum, l) => sum + (l.qty * l.rate * l.product.gst_rate) / 100,
        0,
      ),
    );
    const total = round2(taxableTotal + taxTotal);
    const amountPaid = round2(total * args.paidRatio);
    const balance = round2(total - amountPaid);
    const date = isoDaysAgo(args.dayAgo);
    docSeq += 1;
    docs.push({
      id: `doc-${String(docSeq).padStart(4, '0')}`,
      type: args.type,
      invoice_number: `${args.type === 'sale' ? 'INV' : 'PUR'}/2026-27/${String(docSeq).padStart(4, '0')}`,
      contact_id: args.contact.id,
      contact_name: args.contact.name,
      date,
      due_date: isoDaysAhead(args.dueInDays),
      status: balance <= 0.01 ? 'paid' : amountPaid > 0 ? 'partial' : 'sent',
      taxable_total: taxableTotal,
      tax_total: taxTotal,
      total,
      amount_paid: amountPaid,
      balance,
      notes: null,
      created_at: `${date}T10:00:00.000Z`,
      items: args.lines.map((l, idx) => ({
        id: `item-${docSeq}-${idx + 1}`,
        product_id: l.product.id,
        product_name: l.product.name,
        qty: l.qty,
        rate: l.rate,
        taxable_value: round2(l.qty * l.rate),
        line_total: round2(l.qty * l.rate * (1 + l.product.gst_rate / 100)),
        unit_cost: l.product.avg_cost,
        gst_rate: l.product.gst_rate,
      })),
    });
    for (const l of args.lines) {
      movements.push({
        id: `mv-${movements.length + 1}`,
        product_id: l.product.id,
        type: args.type,
        qty: args.type === 'sale' ? -l.qty : l.qty,
        unit_cost: l.product.avg_cost,
        note: `From ${args.type === 'sale' ? 'invoice' : 'bill'} ${docSeq}`,
        created_at: `${date}T10:00:00.000Z`,
      });
    }
  };

  // 180 days of wholesale activity: 2 invoices/day plus a restock every third
  // day. The old seed sold ~₹180 per invoice against ₹86k of expenses, which
  // made the demo dashboard show a −1400% net margin. Quantities here are
  // wholesale-sized so a month of sales comfortably clears operating costs.
  for (let day = 179; day >= 0; day -= 1) {
    if (day % 3 === 0) {
      const supplier = suppliers[(day / 3) % suppliers.length];
      const lines = Array.from({ length: 1 + (day % 2) }, (_, m) => {
        const product = products[(day + m * 7) % products.length];
        return {
          product,
          qty: 40 + ((day * 3 + m * 17) % 80),
          rate: product.purchase_price,
        };
      });
      pushDoc({
        type: 'purchase',
        dayAgo: day,
        contact: supplier,
        lines,
        dueInDays: 20,
        paidRatio: 1,
      });
    }
    for (let k = 0; k < 2; k += 1) {
      const contact = salesContacts[(day * 3 + k) % salesContacts.length];
      const nItems = 2 + ((day + k) % 2);
      const lines = Array.from({ length: nItems }, (_, m) => {
        const product = products[(day * 5 + k * 7 + m * 3) % products.length];
        return {
          product,
          qty: 10 + ((day * 3 + k * 11 + m * 17) % 31),
          rate: product.selling_price + ((day + k + m) % 4) * 5,
        };
      });
      // Most old invoices are settled; only recent ones can still be open, so
      // the demo does not show six months of unpaid bills piling up.
      const paidRatio =
        day > 24 ? 1 : (day + k) % 5 === 0 ? 0 : (day + k) % 5 === 1 ? 0.4 : 1;
      pushDoc({ type: 'sale', dayAgo: day, contact, lines, dueInDays: 15, paidRatio });
    }
  }

  // Keep three customers deliberately in arrears so receivables aging has
  // something real to show. Their invoices sit outside the 30-day KPI window.
  [...DEMO_CHURN_CUSTOMERS]
    .map((id) => contacts.find((c) => c.id === id))
    .filter((c): c is Contact => Boolean(c))
    .forEach((contact, idx) => {
      const product = products[(idx * 4 + 2) % products.length];
      pushDoc({
        type: 'sale',
        dayAgo: 65 + idx * 5,
        contact,
        lines: [{ product, qty: 30 + idx * 8, rate: product.selling_price }],
        dueInDays: -33,
        paidRatio: 0,
      });
    });

  // Expenses exist for every one of the six months shown on the trend chart,
  // not just the current one. Without this the profit line ignored overheads
  // in the past and looked impossibly healthy.
  const expenses: Expense[] = [];
  for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo -= 1) {
    EXPENSE_SEED.forEach(([category, amount, daysAgo, note], i) => {
      const drift = 1 + (((monthsAgo * 7 + i * 3) % 9) - 4) / 100;
      const day =
        monthsAgo === 0
          ? 1 + Math.min(new Date().getDate() - 1, Math.round((i * new Date().getDate()) / EXPENSE_SEED.length))
          : [2, 5, 8, 11, 14, 17, 20, 23][i] ?? daysAgo;
      const expenseDate = isoMonthDay(monthsAgo, day);
      expenses.push({
        id: `exp-${monthsAgo}-${i}`,
        category,
        amount: round2(amount * drift),
        vendor: note,
        expense_date: expenseDate,
        payment_mode: 'bank',
        notes: note,
        created_at: `${expenseDate}T09:00:00.000Z`,
      });
    });
  }

  return { products, contacts, docs, expenses, movements, chat: [], operations: [], seq: 1000 };
}

function makeEmptyStore(): Store {
  return { products: [], contacts: [], docs: [], expenses: [], movements: [], chat: [], operations: [], seq: 1000 };
}

const stores: Partial<Record<'demo' | 'user', Store>> = {};
function db(): Store {
  const account = getActiveGuestAccount();
  if (!stores[account]) {
    stores[account] = account === 'user' ? makeEmptyStore() : makeStore();
  }
  return stores[account]!;
}

// ---------------------------------------------------------------------------
// Derived values
// ---------------------------------------------------------------------------

function contactRow(c: Contact) {
  const d = db();
  const docs = d.docs.filter((doc) => doc.contact_id === c.id && doc.status !== 'draft' && doc.status !== 'cancelled');
  const sales = docs.filter((x) => x.type === 'sale');
  const purchases = docs.filter((x) => x.type === 'purchase');
  const sum = (list: Doc[], key: 'balance' | 'total' | 'amount_paid') =>
    round2(list.reduce((a, x) => a + Number(x[key] ?? 0), 0));
  const receivable = sum(sales, 'balance');
  const payable = sum(purchases, 'balance');
  const outstanding = c.type === 'supplier' ? payable : receivable;
  const today = new Date();
  const oldest = docs.reduce((max, doc) => {
    if (doc.balance <= 0.01) return max;
    const due = new Date(`${doc.due_date}T00:00:00`);
    const days = Math.floor((today.getTime() - due.getTime()) / 86_400_000);
    return days > max ? days : max;
  }, 0);
  return {
    ...c,
    address: c.billing_address,
    balance_value: c.type === 'supplier' ? sum(purchases, 'total') : sum(sales, 'total'),
    paid: c.type === 'supplier' ? sum(purchases, 'amount_paid') : sum(sales, 'amount_paid'),
    receivable,
    payable,
    outstanding,
    oldest_days: oldest,
  };
}

function transactionRow(doc: Doc) {
  return {
    type: doc.type,
    id: doc.id,
    invoice_number: doc.invoice_number,
    contact_id: doc.contact_id,
    contact_name: doc.contact_name,
    date: doc.date,
    due_date: doc.due_date,
    status: doc.status,
    total: doc.total,
    amount_paid: doc.amount_paid,
    balance: doc.balance,
    created_at: doc.created_at,
  };
}

function reportPayload(type: string, start: string, end: string, category: string) {
  const d = db();
  const inRange = (date: string) => date >= start && date <= end;
  const docs = d.docs.filter((x) => inRange(x.date) && x.status !== 'draft' && x.status !== 'cancelled');
  const exps = d.expenses.filter((x) => inRange(x.expense_date));
  const meta = {
    title: {
      'profit-loss': 'Profit & Loss Statement',
      'sales-register': 'Sales Register',
      'inventory-valuation': 'Inventory Valuation & Stock Movement',
      aging: 'Receivables & Payables Aging',
    }[type] ?? 'Report',
    businessName: getGuestBusiness().name,
    gstin: getGuestBusiness().gstin,
    currency: 'INR',
    startDate: start,
    endDate: end,
    category: category || 'All',
  };

  if (type === 'profit-loss') {
    const sales = round2(docs.filter((x) => x.type === 'sale').reduce((a, x) => a + x.taxable_total, 0));
    const cogs = round2(docs.filter((x) => x.type === 'sale').reduce((a, x) => a + x.items.reduce((s, i) => s + i.qty * i.unit_cost, 0), 0));
    const gross = round2(sales - cogs);
    const byCat = new Map<string, number>();
    for (const e of exps) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
    const filtered = [...byCat.entries()].filter(([c]) => !category || c === category);
    const rows = [
      { label: 'Gross Sales (net of GST)', amount: sales },
      { label: 'Less: Cost of Goods Sold (COGS)', amount: -cogs },
      { label: 'Gross Profit', amount: gross, bold: true },
      ...filtered.sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ label: `${c} expense`, amount: -round2(v) })),
      { label: 'Total Operating Expenses', amount: -round2([...byCat.values()].reduce((a, v) => a + v, 0)), bold: true },
      { label: 'Net Profit', amount: round2(gross - [...byCat.values()].reduce((a, v) => a + v, 0)), bold: true },
    ];
    const opEx = round2([...byCat.values()].reduce((a, v) => a + v, 0));
    return {
      type, meta,
      columns: [
        { key: 'label', label: 'Particular', align: 'left' },
        { key: 'amount', label: 'Amount (₹)', align: 'right', kind: 'money' },
      ],
      rows,
      kpis: [
        { label: 'Revenue', value: sales, kind: 'money' },
        { label: 'COGS', value: cogs, kind: 'money' },
        { label: 'Gross Profit', value: gross, kind: 'money' },
        { label: 'Net Profit', value: round2(gross - opEx), kind: 'money' },
        { label: 'Gross Margin', value: sales > 0 ? round2((gross / sales) * 100) : 0, kind: 'percent' },
        { label: 'Net Margin', value: sales > 0 ? round2(((gross - opEx) / sales) * 100) : 0, kind: 'percent' },
      ],
      summary: { revenue: sales, cogs, grossProfit: gross, operatingExpenses: opEx, netProfit: round2(gross - opEx) },
    };
  }

  if (type === 'sales-register') {
    let list = docs.filter((x) => x.type === 'sale');
    if (category) list = list.filter((x) => x.status === category);
    const rows = list.map((x) => ({
      invoice_no: x.invoice_number, date: x.date, customer: x.contact_name,
      taxable_total: x.taxable_total, tax_total: x.tax_total, total: x.total,
      amount_paid: x.amount_paid, balance: x.balance, status: x.status,
    }));
    const totalSales = round2(rows.reduce((a, r) => a + r.taxable_total, 0));
    const collected = round2(rows.reduce((a, r) => a + r.amount_paid, 0));
    const outstanding = round2(rows.reduce((a, r) => a + r.balance, 0));
    return {
      type, meta,
      columns: [
        { key: 'invoice_no', label: 'Invoice #' },
        { key: 'date', label: 'Date', kind: 'date' },
        { key: 'customer', label: 'Customer' },
        { key: 'taxable_total', label: 'Taxable (₹)', align: 'right', kind: 'money' },
        { key: 'tax_total', label: 'GST (₹)', align: 'right', kind: 'money' },
        { key: 'total', label: 'Total (₹)', align: 'right', kind: 'money' },
        { key: 'amount_paid', label: 'Paid (₹)', align: 'right', kind: 'money' },
        { key: 'balance', label: 'Balance (₹)', align: 'right', kind: 'money' },
        { key: 'status', label: 'Status', align: 'center' },
      ],
      rows,
      kpis: [
        { label: 'Invoices', value: rows.length, kind: 'number' },
        { label: 'Net Sales', value: totalSales, kind: 'money' },
        { label: 'Collected', value: collected, kind: 'money' },
        { label: 'Outstanding', value: outstanding, kind: 'money' },
      ],
      summary: { totalSales, totalCollected: collected, outstanding, invoiceCount: rows.length },
    };
  }

  if (type === 'inventory-valuation') {
    let products = d.products.filter((p) => p.is_active);
    if (category) products = products.filter((p) => p.category === category);
    const rows = products.map((p) => {
      const stock = Number(p.current_stock ?? 0);
      const cost = Number(p.avg_cost ?? p.purchase_price);
      const moves = d.movements.filter((m) => m.product_id === p.id && inRange(m.created_at.slice(0, 10)));
      const qtyIn = round2(moves.filter((m) => m.qty > 0).reduce((a, m) => a + m.qty, 0));
      const qtyOut = round2(moves.filter((m) => m.qty < 0).reduce((a, m) => a - m.qty, 0));
      return {
        name: p.name, sku: p.sku, category: p.category, unit: p.unit,
        current_stock: stock, unit_cost: round2(cost), stock_value: round2(stock * cost),
        retail_value: round2(stock * p.selling_price), qty_in: qtyIn, qty_out: qtyOut,
        status: stock <= 0 ? 'Dead Stock' : stock <= p.min_stock_alert ? 'Low Stock' : 'Active',
      };
    });
    const asset = round2(rows.reduce((a, r) => a + r.stock_value, 0));
    return {
      type, meta,
      columns: [
        { key: 'name', label: 'Product' },
        { key: 'sku', label: 'SKU' },
        { key: 'category', label: 'Category' },
        { key: 'unit', label: 'Unit', align: 'center' },
        { key: 'current_stock', label: 'Stock', align: 'right', kind: 'number' },
        { key: 'unit_cost', label: 'Unit Cost (₹)', align: 'right', kind: 'money' },
        { key: 'stock_value', label: 'Stock Value (₹)', align: 'right', kind: 'money' },
        { key: 'retail_value', label: 'Retail Value (₹)', align: 'right', kind: 'money' },
        { key: 'qty_in', label: 'Qty In', align: 'right', kind: 'number' },
        { key: 'qty_out', label: 'Qty Out', align: 'right', kind: 'number' },
        { key: 'status', label: 'Status', align: 'center' },
      ],
      rows,
      kpis: [
        { label: 'Stock Value', value: asset, kind: 'money' },
        { label: 'Products', value: rows.length, kind: 'number' },
        { label: 'Low Stock', value: rows.filter((r) => r.status === 'Low Stock').length, kind: 'number' },
        { label: 'Dead Stock', value: rows.filter((r) => r.status === 'Dead Stock').length, kind: 'number' },
      ],
      summary: { assetValue: asset, productCount: rows.length },
    };
  }

  // aging
  const rows: Array<Record<string, unknown>> = [];
  for (const c of d.contacts) {
    const bal = contactRow(c);
    const isCustomer = c.type === 'customer';
    if (category && category !== c.type) continue;
    if (bal.outstanding <= 0) continue;
    const partyDocs = d.docs.filter((x) => x.contact_id === c.id && x.balance > 0.01);
    const today = new Date();
    const buckets = { current: 0, days_1_30: 0, days_31_60: 0, days_61_90: 0, days_90_plus: 0 };
    for (const doc of partyDocs) {
      const due = new Date(`${doc.due_date}T00:00:00`);
      const days = Math.floor((today.getTime() - due.getTime()) / 86_400_000);
      const b = days <= 0 ? 'current' : days <= 30 ? 'days_1_30' : days <= 60 ? 'days_31_60' : days <= 90 ? 'days_61_90' : 'days_90_plus';
      buckets[b] += doc.balance;
    }
    rows.push({
      party: c.name,
      contact_type: isCustomer ? 'Customer' : 'Supplier',
      outstanding: round2(bal.outstanding),
      current: round2(buckets.current),
      days_1_30: round2(buckets.days_1_30),
      days_31_60: round2(buckets.days_31_60),
      days_61_90: round2(buckets.days_61_90),
      days_90_plus: round2(buckets.days_90_plus),
    });
  }
  const totalReceivables = round2(rows.filter((r) => r.contact_type === 'Customer').reduce((a, r) => a + Number(r.outstanding), 0));
  const totalPayables = round2(rows.filter((r) => r.contact_type === 'Supplier').reduce((a, r) => a + Number(r.outstanding), 0));
  return {
    type, meta,
    columns: [
      { key: 'party', label: 'Party' },
      { key: 'contact_type', label: 'Type', align: 'center' },
      { key: 'outstanding', label: 'Outstanding (₹)', align: 'right', kind: 'money' },
      { key: 'current', label: 'Current (₹)', align: 'right', kind: 'money' },
      { key: 'days_1_30', label: '1–30 days (₹)', align: 'right', kind: 'money' },
      { key: 'days_31_60', label: '31–60 days (₹)', align: 'right', kind: 'money' },
      { key: 'days_61_90', label: '61–90 days (₹)', align: 'right', kind: 'money' },
      { key: 'days_90_plus', label: '90+ days (₹)', align: 'right', kind: 'money' },
    ],
    rows,
    kpis: [
      { label: 'Receivables', value: totalReceivables, kind: 'money' },
      { label: 'Payables', value: totalPayables, kind: 'money' },
      { label: 'Overdue', value: round2(rows.reduce((a, r) => a + Number(r.days_1_30) + Number(r.days_31_60) + Number(r.days_61_90) + Number(r.days_90_plus), 0)), kind: 'money' },
      { label: 'Parties', value: rows.length, kind: 'number' },
    ],
    summary: { totalReceivables, totalPayables, parties: rows.length },
  };
}

function dashboardPayload(range: string) {
  const d = db();
  const days = range === 'today' ? 1 : range === 'week' ? 7 : range === 'month' ? 30 : range === 'quarter' ? 90 : 365;
  const start = isoDaysAgo(days - 1);
  const end = isoDaysAgo(0);
  const docs = d.docs.filter((x) => x.status !== 'draft' && x.status !== 'cancelled' && x.date >= start && x.date <= end);
  const salesDocs = docs.filter((x) => x.type === 'sale');
  const revenue = round2(salesDocs.reduce((a, x) => a + x.taxable_total, 0));
  const cogs = round2(salesDocs.reduce((a, x) => a + x.items.reduce((s, i) => s + i.qty * i.unit_cost, 0), 0));
  const expenses = round2(d.expenses.filter((e) => e.expense_date >= start && e.expense_date <= end).reduce((a, e) => a + e.amount, 0));
  const netProfit = round2(revenue - cogs - expenses);
  const marginPct = revenue > 0 ? round2((netProfit / revenue) * 100) : 0;
  const contacts = d.contacts.map(contactRow);
  const totalReceivables = round2(contacts.filter((c) => c.type === 'customer').reduce((a, c) => a + c.outstanding, 0));
  // Count only the overdue documents, not the customer's whole balance: a
  // customer with one late bill also has current invoices.
  const todayISO = isoDaysAgo(0);
  const overdueByContact = new Map<string, number>();
  for (const doc of d.docs) {
    if (doc.type !== 'sale' || doc.balance <= 0.01 || doc.status === 'cancelled') continue;
    if (doc.due_date >= todayISO) continue;
    overdueByContact.set(doc.contact_id, (overdueByContact.get(doc.contact_id) ?? 0) + doc.balance);
  }
  const overdueOutstanding = round2([...overdueByContact.values()].reduce((a, v) => a + v, 0));
  const lowStock = d.products.filter((p) => p.current_stock <= p.min_stock_alert).slice(0, 8)
    .map((p) => ({ name: p.name, stock: p.current_stock, min: p.min_stock_alert }));
  const overdue = contacts
    .filter((c) => c.type === 'customer' && (overdueByContact.get(c.id) ?? 0) > 0)
    .sort((a, b) => (overdueByContact.get(b.id) ?? 0) - (overdueByContact.get(a.id) ?? 0))
    .slice(0, 8)
    .map((c) => ({
      name: c.name,
      outstanding: round2(overdueByContact.get(c.id) ?? 0),
      daysOverdue: c.oldest_days,
    }));
  const productUnits = new Map<string, { units: number; revenue: number }>();
  for (const doc of salesDocs) for (const i of doc.items) {
    const cur = productUnits.get(i.product_id) ?? { units: 0, revenue: 0 };
    cur.units += i.qty;
    cur.revenue += i.taxable_value;
    productUnits.set(i.product_id, cur);
  }
  const bestSelling = [...productUnits.entries()].sort((a, b) => b[1].units - a[1].units).slice(0, 5)
    .map(([id, v]) => ({ name: d.products.find((p) => p.id === id)?.name ?? 'Product', units: round2(v.units), revenue: round2(v.revenue) }));
  const highestMargin = d.products.filter((p) => p.selling_price > 0)
    .map((p) => ({ name: p.name, marginPct: round2(((p.selling_price - p.avg_cost) / p.selling_price) * 100) }))
    .sort((a, b) => b.marginPct - a.marginPct).slice(0, 5);
  const monthKeys: string[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const dt = new Date();
    dt.setMonth(dt.getMonth() - i);
    monthKeys.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  }
  const monthly = monthKeys.map((key) => {
    const mDocs = d.docs.filter((x) => x.type === 'sale' && x.status !== 'cancelled' && x.date.startsWith(key));
    const mRev = round2(mDocs.reduce((a, x) => a + x.taxable_total, 0));
    const mCogs = round2(mDocs.reduce((a, x) => a + x.items.reduce((s, i) => s + i.qty * i.unit_cost, 0), 0));
    const mExp = round2(d.expenses.filter((e) => e.expense_date.startsWith(key)).reduce((a, e) => a + e.amount, 0));
    return { month: key, revenue: mRev, cogs: mCogs, expenses: mExp, netProfit: round2(mRev - mCogs - mExp) };
  });
  const score = Math.max(0, Math.min(100, Math.round((marginPct > 0 ? Math.min(marginPct * 10, 100) : 0) * 0.5 + 80 * 0.3 + (totalReceivables > 0 ? ((totalReceivables - overdueOutstanding) / totalReceivables) * 100 : 100) * 0.2)));

  const allCustomers = d.contacts.filter((c) => c.type === 'customer');
  const allSales = d.docs.filter((x) => x.type === 'sale' && x.status !== 'draft' && x.status !== 'cancelled');
  const paidAmount = round2(allSales.reduce((a, x) => a + x.amount_paid, 0));
  const pendingAmount = round2(allSales.filter((x) => !x.due_date || x.due_date >= isoDaysAgo(0)).reduce((a, x) => a + x.balance, 0));
  const overdueAmount = round2(overdueByContact ? [...overdueByContact.values()].reduce((a, v) => a + v, 0) : 0);
  const flowTotal = paidAmount + pendingAmount + overdueAmount;
  const cashFlow = {
    paidAmount, pendingAmount, overdueAmount,
    paidPct: flowTotal > 0 ? round2((paidAmount / flowTotal) * 100) : 0,
    pendingPct: flowTotal > 0 ? round2((pendingAmount / flowTotal) * 100) : 0,
    overduePct: flowTotal > 0 ? round2((overdueAmount / flowTotal) * 100) : 0,
  };
  const countByContact = new Map<string, number>();
  const revenueByContact = new Map<string, number>();
  for (const x of allSales) {
    countByContact.set(x.contact_id, (countByContact.get(x.contact_id) ?? 0) + 1);
    revenueByContact.set(x.contact_id, (revenueByContact.get(x.contact_id) ?? 0) + x.taxable_total);
  }
  const clients = {
    active: allCustomers.length,
    repeatRate: countByContact.size
      ? round2(([...countByContact.values()].filter((n) => n >= 2).length / countByContact.size) * 100)
      : 0,
  };
  const topClients = [...revenueByContact.entries()]
    .sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([id, revenue]) => {
      const row = d.contacts.find((c) => c.id === id);
      const bal = row ? contactRow(row) : null;
      return {
        id, name: row?.name ?? 'Client', revenue: round2(revenue),
        outstanding: round2(Number(bal?.outstanding ?? 0)),
        reliability: Number(bal?.oldest_days ?? 0) > 0 ? 'Needs follow-up' : 'Reliable',
      };
    });
  const catMap = new Map<string, { revenue: number; profit: number }>();
  for (const x of salesDocs) for (const i of x.items) {
    const p = d.products.find((v) => v.id === i.product_id);
    const key = p?.category ?? 'Other';
    const cur = catMap.get(key) ?? { revenue: 0, profit: 0 };
    cur.revenue += i.taxable_value;
    cur.profit += i.taxable_value - i.qty * i.unit_cost;
    catMap.set(key, cur);
  }
  const categories = [...catMap.entries()].map(([name, v]) => ({ name, revenue: round2(v.revenue), profit: round2(v.profit) })).sort((a, b) => b.revenue - a.revenue).slice(0, 6);
  const stockValue = round2(d.products.reduce((a, p) => a + p.current_stock * p.avg_cost, 0));
  const inventoryHealth = {
    stockValue,
    optimalPct: d.products.length ? round2(((d.products.length - lowStock.length) / d.products.length) * 100) : 100,
    lowStockCount: lowStock.length,
  };
  const recentActivity = [...d.docs]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 8)
    .map((x) => ({
      id: x.id, reference: x.invoice_number, party: x.contact_name, date: x.date,
      amount: x.total, type: x.type, status: x.status,
    }));
  const receivablesQueue = overdue.slice(0, 6).map((o) => ({
    id: contacts.find((c) => c.name === o.name)?.id ?? '',
    client: o.name, outstanding: o.outstanding, overdueDays: o.daysOverdue,
  }));

  return {
    range, periodStart: start, periodEnd: end,
    kpis: {
      revenue, cogs, expenses, netProfit, marginPct,
      pendingReceivables: totalReceivables,
      productCount: d.products.length,
      lowStockCount: lowStock.length,
      totalReceivables,
      overdueOutstanding,
    },
    prev: { revenue: 0, cogs: 0, expenses: 0, netProfit: 0, marginPct: 0, pendingReceivables: 0, productCount: 0, lowStockCount: 0, totalReceivables: 0, overdueOutstanding: 0 },
    trends: { revenue: null, netProfit: null, marginPct: null, expenses: null },
    health: { score },
    recommendations: [
      ...(lowStock.length ? [`Reorder ${lowStock.length} low-stock items: ${lowStock.slice(0, 3).map((s) => s.name).join(', ')}.`] : []),
      ...(overdue.length ? [`Follow up with ${overdue.length} customers with overdue dues.`] : []),
      'This is sample data. Create a free account to work with your own business numbers.',
    ].slice(0, 3),
    monthly, bestSelling, highestMargin,
    alerts: { lowStock, overdue },
    inventoryHealth, cashFlow, clients, categories, topClients, recentActivity, receivablesQueue,
  };
}

// ---------------------------------------------------------------------------
// AI Operator — guest preview engine
// ---------------------------------------------------------------------------

interface GuestCandidate {
  kind: OperatorOperation['kind'];
  priority: OperatorOperation['priority'];
  title: string;
  summary: string;
  reason: string;
  impactAmount: number;
  confidence: number;
  payload: Record<string, any>;
}

function guestOperatorCandidates(d: Store): GuestCandidate[] {
  const today = isoDaysAgo(0);
  const since = isoDaysAgo(29);
  const candidates: GuestCandidate[] = [];

  const velocity = new Map<string, number>();
  for (const doc of d.docs) {
    if (doc.type !== 'sale' || doc.status === 'draft' || doc.status === 'cancelled' || doc.date < since) continue;
    for (const item of doc.items) velocity.set(item.product_id, (velocity.get(item.product_id) ?? 0) + item.qty);
  }

  const lowStock = d.products
    .filter((product) => product.current_stock <= product.min_stock_alert)
    .sort((a, b) => a.current_stock - b.current_stock);
  if (lowStock.length > 0) {
    const supplier = d.contacts.find((contact) => contact.type === 'supplier') ?? null;
    const items = lowStock.slice(0, 10).map((product) => {
      const sold30 = velocity.get(product.id) ?? 0;
      const target = Math.ceil(Math.max((sold30 / 30) * 21, product.min_stock_alert * 1.5));
      const suggestedQty = Math.max(1, target - product.current_stock);
      return {
        productId: product.id,
        name: product.name,
        sku: product.sku,
        unit: product.unit,
        onHand: round2(product.current_stock),
        minAlert: round2(product.min_stock_alert),
        unitsSold30d: round2(sold30),
        suggestedQty,
        unitCost: round2(product.avg_cost),
        gstRate: product.gst_rate,
        estimatedCost: round2(suggestedQty * product.avg_cost),
        expectedRevenue: round2(suggestedQty * product.selling_price),
      };
    });
    const totalCost = round2(items.reduce((sum, item) => sum + item.estimatedCost, 0));
    const expectedRevenue = round2(items.reduce((sum, item) => sum + item.expectedRevenue, 0));
    const outOfStock = items.filter((item) => item.onHand <= 0).length;
    candidates.push({
      kind: 'restock_purchase',
      priority: outOfStock > 0 ? 'critical' : 'high',
      title: `Restock ${items.length} low-stock item${items.length === 1 ? '' : 's'}`,
      summary: `Buy ${items.reduce((sum, item) => sum + item.suggestedQty, 0)} units for about ${inr(totalCost)}${supplier ? ` from ${supplier.name}` : ''}.`,
      reason: `${outOfStock > 0 ? `${outOfStock} item${outOfStock === 1 ? ' is' : 's are'} out of stock. ` : ''}Quantities are based on 30-day sales and a 21-day cover target. Expected resale value is ${inr(expectedRevenue)}.`,
      impactAmount: totalCost,
      confidence: velocity.size ? 88 : 70,
      payload: {
        supplier: supplier ? { id: supplier.id, name: supplier.name, phone: supplier.phone } : null,
        items,
        totalCost,
        expectedRevenue,
        targetDays: 21,
        narrative: `${items.length} products are below reorder level. ${items.slice(0, 3).map((item) => `${item.name} (${item.suggestedQty} ${item.unit})`).join(', ')} are the biggest gaps.`,
      },
    });
  }

  const openSales = d.docs.filter((doc) => doc.type === 'sale' && doc.balance > 0.01 && doc.status !== 'draft' && doc.status !== 'cancelled');
  const followups = d.contacts
    .filter((contact) => contact.type === 'customer')
    .map((contact) => {
      const bills = openSales.filter((doc) => doc.contact_id === contact.id);
      const outstanding = round2(bills.reduce((sum, doc) => sum + doc.balance, 0));
      const overdueBills = bills.filter((doc) => doc.due_date < today);
      const overdue = round2(overdueBills.reduce((sum, doc) => sum + doc.balance, 0));
      const oldest = bills.reduce((max, doc) => {
        const days = Math.max(0, Math.floor((new Date(`${today}T00:00:00`).getTime() - new Date(`${doc.due_date}T00:00:00`).getTime()) / 86_400_000));
        return Math.max(max, days);
      }, 0);
      return { contact, bills, outstanding, overdue, oldest };
    })
    .filter((row) => row.outstanding > 0)
    .sort((a, b) => b.outstanding - a.outstanding)
    .slice(0, 6);

  if (followups.length) {
    const clients = followups.map((row) => {
      const bills = row.bills.slice(0, 4);
      const invoiceText = bills.map((bill) => `#${bill.invoice_number} (${inr(bill.balance)})`).join(', ');
      return {
        contactId: row.contact.id,
        name: row.contact.name,
        phone: row.contact.phone,
        outstanding: row.outstanding,
        overdueDays: row.oldest,
        invoices: bills.map((bill) => ({ id: bill.id, invoiceNo: bill.invoice_number, balance: bill.balance, dueDate: bill.due_date })),
        message: `Namaste ${row.contact.name}, a gentle reminder that ${invoiceText || 'your outstanding invoices'} is outstanding${row.overdue > 0 ? ` and now ${row.oldest} days overdue` : ''}. Kindly arrange payment or let us know when to expect it. Thank you — ${inr(row.outstanding)} in total.`,
      };
    });
    const totalOutstanding = round2(clients.reduce((sum, client) => sum + client.outstanding, 0));
    const overdueTotal = round2(followups.reduce((sum, row) => sum + row.overdue, 0));
    candidates.push({
      kind: 'payment_followups',
      priority: overdueTotal > 0 ? 'high' : 'medium',
      title: `Prepare ${clients.length} payment follow-up${clients.length === 1 ? '' : 's'}`,
      summary: `${inr(totalOutstanding)} is outstanding${overdueTotal > 0 ? `, including ${inr(overdueTotal)} overdue` : ''}. Personalised messages are ready.`,
      reason: `The oldest due is ${Math.max(...clients.map((client) => client.overdueDays))} days overdue. Approving prepares WhatsApp messages for you to review and send.`,
      impactAmount: totalOutstanding,
      confidence: 94,
      payload: { clients, totalOutstanding, overdueTotal },
    });
  }

  const history = new Map<string, {
    dates: Set<string>;
    revenue: number;
    products: Map<string, { name: string; qty: number; orders: Set<string> }>;
  }>();
  for (const doc of d.docs) {
    if (doc.type !== 'sale' || doc.status === 'draft' || doc.status === 'cancelled') continue;
    const entry = history.get(doc.contact_id) ?? { dates: new Set<string>(), revenue: 0, products: new Map() };
    entry.dates.add(doc.date);
    entry.revenue += doc.taxable_total;
    for (const item of doc.items) {
      const product = entry.products.get(item.product_id) ?? { name: item.product_name, qty: 0, orders: new Set<string>() };
      product.qty += item.qty;
      product.orders.add(doc.date);
      entry.products.set(item.product_id, product);
    }
    history.set(doc.contact_id, entry);
  }

  const draftClients = [...history.entries()]
    .map(([contactId, entry]) => {
      const dates = [...entry.dates].sort();
      const lastDate = dates[dates.length - 1] ?? today;
      const firstDate = dates[0] ?? lastDate;
      const spanDays = Math.max(1, Math.floor((new Date(`${lastDate}T00:00:00`).getTime() - new Date(`${firstDate}T00:00:00`).getTime()) / 86_400_000));
      const cadence = Math.max(7, Math.round(spanDays / Math.max(dates.length - 1, 1)));
      const daysSince = Math.max(0, Math.floor((new Date(`${today}T00:00:00`).getTime() - new Date(`${lastDate}T00:00:00`).getTime()) / 86_400_000));
      return { contactId, entry, dates, lastDate, daysSince, cadence, due: daysSince >= Math.max(7, Math.round(cadence * 0.8)) };
    })
    .filter((row) => row.entry.dates.size >= 2 && row.due)
    .sort((a, b) => b.entry.revenue - a.entry.revenue)
    .slice(0, 2)
    .map((row) => {
      const contact = d.contacts.find((item) => item.id === row.contactId);
      if (!contact) return null;
      const items = [...row.entry.products.entries()]
        .sort((a, b) => b[1].qty - a[1].qty)
        .slice(0, 3)
        .map(([productId, value]) => {
          const product = d.products.find((item) => item.id === productId);
          const qty = Math.max(1, Math.ceil(value.qty / Math.max(value.orders.size, 1)));
          const rate = round2(product?.selling_price ?? 0);
          const gstRate = product?.gst_rate ?? 0;
          return {
            productId,
            name: product?.name ?? value.name,
            qty,
            rate,
            gstRate,
            unitCost: round2(product?.avg_cost ?? 0),
            lineTotal: round2(qty * rate * (1 + gstRate / 100)),
          };
        })
        .filter((item) => item.rate > 0);
      if (!items.length) return null;
      return {
        contactId: contact.id,
        name: contact.name,
        phone: contact.phone,
        rationale: `Usually reorders every ~${row.cadence} days; last invoice was ${row.daysSince} days ago.`,
        total: round2(items.reduce((sum, item) => sum + item.lineTotal, 0)),
        items,
      };
    })
    .filter((client): client is NonNullable<typeof client> => Boolean(client));

  if (draftClients.length) {
    const total = round2(draftClients.reduce((sum, client) => sum + client.total, 0));
    candidates.push({
      kind: 'replenishment_invoices',
      priority: 'medium',
      title: `Prepare ${draftClients.length} replenishment invoice${draftClients.length === 1 ? '' : 's'}`,
      summary: `Draft GST invoices worth ${inr(total)} for repeat customers whose reorder window is due.`,
      reason: "Built from each client's own order history and current selling prices. Drafts stay editable and do not affect stock until issued.",
      impactAmount: total,
      confidence: 82,
      payload: { clients: draftClients, total },
    });
  }

  return candidates;
}

function ensureGuestOperations(d: Store): OperatorOperation[] {
  const today = isoDaysAgo(0);
  const candidates = guestOperatorCandidates(d);
  const todayPrefix = `aiop-${today}-`;

  for (const candidate of candidates) {
    const existing = d.operations.find((operation) => operation.id === `${todayPrefix}${candidate.kind}`);
    if (existing) {
      if (existing.status === 'pending') {
        Object.assign(existing, candidate, { status: 'pending' as const });
      }
      continue;
    }
    d.operations.push({
      ...candidate,
      id: `${todayPrefix}${candidate.kind}`,
      status: 'pending',
      preparedDocs: [],
      createdAt: new Date().toISOString(),
      approvedAt: null,
    });
  }

  d.operations = d.operations.filter((operation) =>
    operation.status !== 'pending' || candidates.some((candidate) => operation.id === `${todayPrefix}${candidate.kind}`),
  );
  return d.operations;
}

function guestPrepared(operations: OperatorOperation[]) {
  return operations
    .filter((operation) => operation.status === 'approved' && operation.preparedDocs.length > 0)
    .map((operation) => ({
      actionId: operation.id,
      actionTitle: operation.title,
      kind: operation.kind,
      approvedAt: operation.approvedAt ?? null,
      artifacts: operation.preparedDocs,
    }));
}

async function realAssistant(request: {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  businessContext?: unknown;
}): Promise<{ answer: string }> {
  // In production this resolves to the Vercel serverless function; in dev to Express.
  const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
  const res = await fetch(`${base}/api/assistant`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: request.message, history: request.history, businessContext: request.businessContext }),
  });
  if (!res.ok) throw new Error(`assistant_error_${res.status}`);
  return (await res.json()) as { answer: string };
}

function guestAssistantContext(): Record<string, unknown> {
  const snapshot = guestOperatorSnapshot();
  const dash = dashboardPayload('month');
  return {
    business: { name: getGuestBusiness().name, businessType: getGuestBusiness().business_type, currency: 'INR', state: getGuestBusiness().state },
    todayBriefing: snapshot.briefing,
    dashboardKpis: dash.kpis,
    lowStock: dash.alerts.lowStock,
    overdue: dash.alerts.overdue,
    topClients: dash.topClients.slice(0, 6),
    monthly: dash.monthly.slice(-6),
    recentActivity: dash.recentActivity.slice(0, 8),
    recommendations: dash.recommendations,
    approvals: snapshot.approvals.map((a) => ({ id: a.id, kind: a.kind, title: a.title, status: a.status, summary: a.summary, reason: a.reason })),
    prepared: snapshot.prepared.map((p) => ({ actionTitle: p.actionTitle, kind: p.kind, artifacts: p.artifacts.slice(0, 3) })),
  };
}

function localGeneralFallback(text: string, context: Record<string, unknown>): string {
  const lower = text.toLowerCase();
  const kpis = context.dashboardKpis as { revenue?: number; netProfit?: number; expenses?: number; marginPct?: number } | undefined;
  if (/\b(hello|hi|hey|gm|good morning|good afternoon|good evening)\b/.test(lower)) {
    return 'Hello! I’m BizPilot Copilot — your AI assistant inside BizPilot AI. Ask me anything, about your business or not.';
  }
  if (/\b(business|profit|revenue|sales|expense|stock|client|dues|overdue|margin)\b/.test(lower)) {
    return `I can see your last month: **${inr(kpis?.revenue ?? 0)}** revenue, **${inr(kpis?.netProfit ?? 0)}** net profit. Ask again or connect your account for live details.`;
  }
  return `I couldn’t reach AI services right now. Please try again in a moment — I’m ready to answer anything else.`;
}

function guestOperatorSnapshot() {
  const d = db();
  const today = isoDaysAgo(0);
  const operations = ensureGuestOperations(d);
  const todaySales = d.docs.filter((doc) => doc.type === 'sale' && doc.date === today && doc.status !== 'draft' && doc.status !== 'cancelled');
  const todayExpenses = d.expenses.filter((expense) => expense.expense_date === today);
  const sales = round2(todaySales.reduce((sum, doc) => sum + doc.taxable_total, 0));
  const cogs = round2(todaySales.reduce((sum, doc) => sum + doc.items.reduce((lineSum, item) => lineSum + item.qty * item.unit_cost, 0), 0));
  const expenses = round2(todayExpenses.reduce((sum, expense) => sum + expense.amount, 0));
  const profit = round2(sales - cogs - expenses);
  const collected = round2(todaySales.reduce((sum, doc) => sum + doc.amount_paid, 0));
  const openSales = d.docs.filter((doc) => doc.type === 'sale' && doc.balance > 0.01 && doc.status !== 'draft' && doc.status !== 'cancelled');
  const totalReceivables = round2(openSales.reduce((sum, doc) => sum + doc.balance, 0));
  const overdueReceivables = round2(openSales.filter((doc) => doc.due_date < today).reduce((sum, doc) => sum + doc.balance, 0));
  const lowStock = d.products.filter((product) => product.current_stock <= product.min_stock_alert);
  const stockValue = round2(d.products.reduce((sum, product) => sum + product.current_stock * product.avg_cost, 0));
  const pending = operations.filter((operation) => operation.status === 'pending');
  const prepared = guestPrepared(operations);
  const isEmptyWorkspace = d.products.length === 0 && openSales.length === 0 && todaySales.length === 0;
  const marginPct = sales > 0 ? (profit / sales) * 100 : 0;
  const marginScore = sales > 0 ? Math.max(0, Math.min(100, marginPct * 5)) : 55;
  const stockScore = d.products.length ? ((d.products.length - lowStock.length) / d.products.length) * 100 : 100;
  const collectionScore = totalReceivables > 0 ? ((totalReceivables - overdueReceivables) / totalReceivables) * 100 : 100;
  const healthScore = isEmptyWorkspace ? 60 : Math.max(0, Math.min(100, Math.round(marginScore * 0.3 + stockScore * 0.35 + collectionScore * 0.35)));
  const status = isEmptyWorkspace ? 'watch' : healthScore < 45 || overdueReceivables > totalReceivables * 0.55 ? 'critical' : pending.length > 0 || lowStock.length > 0 || overdueReceivables > 0 ? 'watch' : 'good';
  const topSale = [...todaySales].sort((a, b) => b.total - a.total)[0];
  const topItem = topSale?.items[0];
  const oldestDue = openSales.filter((doc) => doc.due_date < today).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];

  const headline = pending.length
    ? `${pending.length} decision${pending.length === 1 ? '' : 's'} ready for your approval`
    : overdueReceivables > 0 && lowStock.length > 0
      ? `${inr(overdueReceivables)} overdue and ${lowStock.length} item${lowStock.length === 1 ? '' : 's'} low on stock`
      : overdueReceivables > 0
        ? `${inr(overdueReceivables)} is still overdue`
        : lowStock.length > 0
          ? `${lowStock.length} product${lowStock.length === 1 ? ' needs' : 's need'} restocking`
          : sales > 0
            ? 'Today is running smoothly'
            : 'Your workspace is ready when you are';
  const summary = [
    sales > 0 ? `You billed ${inr(sales)} across ${todaySales.length} invoice${todaySales.length === 1 ? '' : 's'} today, with ${inr(profit)} net profit.` : 'No sales have been billed yet today.',
    overdueReceivables > 0 ? `${inr(overdueReceivables)} is overdue.` : 'No overdue receivables.',
    d.products.length === 0 ? 'No inventory has been added yet.' : lowStock.length > 0 ? `${lowStock.length} product${lowStock.length === 1 ? ' is' : 's are'} below reorder level.` : 'Inventory is above reorder levels.',
    pending.length ? `I have prepared ${pending.length} action${pending.length === 1 ? '' : 's'} for you.` : '',
  ].filter(Boolean).join(' ');

  const highlights = [
    topSale ? `${topSale.contact_name} was today's largest invoice at ${inr(topSale.total)}.` : '',
    collected > 0 ? `${inr(collected)} was collected today.` : '',
    expenses > 0 ? `Operating expenses today were ${inr(expenses)}.` : '',
    topItem ? `${topItem.product_name} led today's billed items.` : '',
  ].filter(Boolean);
  if (!highlights.length) highlights.push('No transactions yet — the AI operator is watching demand, dues and stock.');

  const risks: Array<{ level: 'critical' | 'warning' | 'info'; title: string; detail: string }> = [];
  if (overdueReceivables > 0) risks.push({
    level: overdueReceivables > totalReceivables * 0.5 ? 'critical' : 'warning',
    title: `${inr(overdueReceivables)} overdue`,
    detail: oldestDue ? `${oldestDue.contact_name} is the oldest due, ${Math.max(0, Math.floor((new Date(`${today}T00:00:00`).getTime() - new Date(`${oldestDue.due_date}T00:00:00`).getTime()) / 86_400_000))} days late.` : 'Prepare follow-ups from the approval queue.',
  });
  if (lowStock.length) risks.push({ level: 'warning', title: `${lowStock.length} low-stock item${lowStock.length === 1 ? '' : 's'}`, detail: 'The restock purchase order is ready for approval.' });
  if (!sales) risks.push({ level: 'info', title: 'No sales billed today', detail: 'Use the day to clear follow-ups and prepare tomorrow’s stock.' });
  if (pending.length) risks.push({ level: 'info', title: `${pending.length} approval${pending.length === 1 ? '' : 's'} waiting`, detail: 'Approving an action prepares the real document or message.' });

  return {
    generatedAt: new Date().toISOString(),
    date: today,
    business: { name: getGuestBusiness().name, currency: 'INR' },
    briefing: {
      headline,
      summary,
      healthScore,
      status,
      metrics: {
        todaySales: sales,
        todayProfit: profit,
        todayInvoices: todaySales.length,
        collectedToday: collected,
        expensesToday: expenses,
        overdueReceivables,
        totalReceivables,
        lowStockCount: lowStock.length,
        stockValue,
        pendingApprovals: pending.length,
        preparedDocs: prepared.reduce((sum, item) => sum + item.artifacts.length, 0),
      },
      highlights: highlights.slice(0, 4),
      risks: risks.slice(0, 4),
    },
    approvals: operations.map((operation) => ({
      id: operation.id,
      kind: operation.kind,
      title: operation.title,
      summary: operation.summary,
      reason: operation.reason,
      status: operation.status,
      priority: operation.priority,
      impactAmount: operation.impactAmount,
      confidence: operation.confidence,
      payload: operation.payload,
      preparedDocs: operation.preparedDocs,
      createdAt: operation.createdAt,
      approvedAt: operation.approvedAt ?? null,
    })),
    prepared,
  };
}

function guestCreateDraftDoc(
  d: Store,
  type: 'sale' | 'purchase',
  contact: Contact,
  items: Array<{ productId: string; name: string; qty: number; rate: number; gstRate: number; unitCost: number }>,
  notes: string,
): Doc {
  const docItems: DocItem[] = items.map((item) => {
    const taxable = round2(item.qty * item.rate);
    const tax = round2(taxable * item.gstRate / 100);
    return {
      id: uid('item'),
      product_id: item.productId,
      product_name: item.name,
      qty: item.qty,
      rate: item.rate,
      taxable_value: taxable,
      line_total: round2(taxable + tax),
      unit_cost: item.unitCost,
      gst_rate: item.gstRate,
    };
  });
  const taxableTotal = round2(docItems.reduce((sum, item) => sum + item.taxable_value, 0));
  const taxTotal = round2(docItems.reduce((sum, item) => sum + item.taxable_value * item.gst_rate / 100, 0));
  const total = round2(taxableTotal + taxTotal);
  const doc: Doc = {
    id: uid('doc'),
    type,
    invoice_number: `${type === 'sale' ? 'INV' : 'PUR'}/2026-27/${String(++d.seq).padStart(4, '0')}`,
    contact_id: contact.id,
    contact_name: contact.name,
    date: isoDaysAgo(0),
    due_date: isoDaysAhead(15),
    status: 'draft',
    taxable_total: taxableTotal,
    tax_total: taxTotal,
    total,
    amount_paid: 0,
    balance: total,
    items: docItems,
    notes,
    created_at: new Date().toISOString(),
  };
  d.docs.unshift(doc);
  return doc;
}

function guestApproveOperation(d: Store, id: string): OperatorOperation {
  const operation = d.operations.find((item) => item.id === id);
  if (!operation) throw new Error('AI action not found');
  if (operation.status !== 'pending') throw new Error('This action has already been handled');

  if (operation.kind === 'restock_purchase') {
    const supplier = d.contacts.find((contact) => contact.id === operation.payload.supplier?.id);
    const items = (operation.payload.items ?? []) as Array<{
      productId: string; name: string; suggestedQty: number; unitCost: number; gstRate: number;
    }>;
    const draftText = [
      `Purchase order draft — ${isoDaysAgo(0)}`,
      `Supplier: ${supplier?.name ?? operation.payload.supplier?.name ?? 'Not selected'}`,
      ...items.map((item) => `${item.name}: ${item.suggestedQty} @ ${inr(item.unitCost)}`),
      `Estimated pre-tax total: ${inr(operation.payload.totalCost ?? 0)}`,
      'PO total includes GST.',
    ].join('\n');
    if (supplier && items.length) {
      const doc = guestCreateDraftDoc(
        d,
        'purchase',
        supplier,
        items.map((item) => ({
          productId: item.productId,
          name: item.name,
          qty: item.suggestedQty,
          rate: item.unitCost,
          gstRate: item.gstRate ?? 0,
          unitCost: item.unitCost,
        })),
        `AI operator purchase order. ${operation.payload.narrative ?? ''}`.trim(),
      );
      operation.preparedDocs = [{
        kind: 'purchase_order',
        id: doc.id,
        label: `Purchase order ${doc.invoice_number}`,
        number: doc.invoice_number,
        amount: doc.total,
        body: draftText,
        meta: { supplier: supplier.name },
      }];
    } else {
      operation.preparedDocs = [{
        kind: 'purchase_order',
        label: 'Draft purchase order (supplier not set)',
        number: null,
        amount: round2(operation.payload.totalCost ?? 0),
        body: draftText,
      }];
    }
  }

  if (operation.kind === 'payment_followups') {
    operation.preparedDocs = (operation.payload.clients ?? []).map((client: any) => ({
      kind: 'message',
      id: client.contactId,
      label: `Follow-up for ${client.name}`,
      amount: client.outstanding,
      body: client.message,
      phone: client.phone,
      href: client.phone ? `https://wa.me/${String(client.phone).replace(/\D/g, '')}?text=${encodeURIComponent(client.message)}` : null,
      meta: { overdueDays: client.overdueDays, invoices: client.invoices },
    }));
  }

  if (operation.kind === 'replenishment_invoices') {
    operation.preparedDocs = [];
    for (const client of (operation.payload.clients ?? []) as any[]) {
      const contact = d.contacts.find((item) => item.id === client.contactId);
      if (!contact || !client.items?.length) continue;
      const doc = guestCreateDraftDoc(
        d,
        'sale',
        contact,
        client.items.map((item: any) => {
          const product = d.products.find((value) => value.id === item.productId);
          return {
            productId: item.productId,
            name: item.name,
            qty: item.qty,
            rate: item.rate,
            gstRate: item.gstRate ?? 0,
            unitCost: item.unitCost ?? product?.avg_cost ?? 0,
          };
        }),
        `AI operator draft replenishment invoice. ${client.rationale}`,
      );
      operation.preparedDocs.push({
        kind: 'draft_invoice',
        id: doc.id,
        label: `Draft invoice for ${contact.name}`,
        number: doc.invoice_number,
        amount: doc.total,
        meta: { rationale: client.rationale, items: client.items },
      });
    }
  }

  operation.status = 'approved';
  operation.approvedAt = new Date().toISOString();
  return operation;
}

function guestDayReport(date: string) {
  const d = db();
  const yesterday = (() => {
    const value = new Date(`${date}T00:00:00`);
    value.setDate(value.getDate() - 1);
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  })();
  const todaySales = d.docs.filter((doc) => doc.type === 'sale' && doc.date === date && doc.status !== 'draft' && doc.status !== 'cancelled');
  const yesterdaySales = d.docs.filter((doc) => doc.type === 'sale' && doc.date === yesterday && doc.status !== 'draft' && doc.status !== 'cancelled');
  const expenses = d.expenses.filter((expense) => expense.expense_date === date);
  const sales = round2(todaySales.reduce((sum, doc) => sum + doc.taxable_total, 0));
  const cogs = round2(todaySales.reduce((sum, doc) => sum + doc.items.reduce((lineSum, item) => lineSum + item.qty * item.unit_cost, 0), 0));
  const expenseTotal = round2(expenses.reduce((sum, expense) => sum + expense.amount, 0));
  const netProfit = round2(sales - cogs - expenseTotal);
  const collected = round2(todaySales.reduce((sum, doc) => sum + doc.amount_paid, 0));
  const yesterdayRevenue = round2(yesterdaySales.reduce((sum, doc) => sum + doc.taxable_total, 0));
  const salesChangePct = yesterdayRevenue > 0 ? round2(((sales - yesterdayRevenue) / yesterdayRevenue) * 100) : null;
  const openSales = d.docs.filter((doc) => doc.type === 'sale' && doc.balance > 0.01 && doc.status !== 'draft' && doc.status !== 'cancelled');
  const totalReceivables = round2(openSales.reduce((sum, doc) => sum + doc.balance, 0));
  const overdueReceivables = round2(openSales.filter((doc) => doc.due_date < date).reduce((sum, doc) => sum + doc.balance, 0));
  const lowStockCount = d.products.filter((product) => product.current_stock <= product.min_stock_alert).length;
  const operations = d.operations.filter((operation) => operation.id.includes(date));
  const approved = operations.filter((operation) => operation.status === 'approved');
  const rejected = operations.filter((operation) => operation.status === 'rejected');
  const pending = operations.filter((operation) => operation.status === 'pending');
  const preparedDocs = approved.flatMap((operation) => operation.preparedDocs);

  const products = new Map<string, { name: string; units: number; revenue: number }>();
  for (const doc of todaySales) for (const item of doc.items) {
    const entry = products.get(item.product_name) ?? { name: item.product_name, units: 0, revenue: 0 };
    entry.units += item.qty;
    entry.revenue += item.taxable_value;
    products.set(item.product_name, entry);
  }
  const topProducts = [...products.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 4).map((item) => ({
    name: item.name, units: round2(item.units), revenue: round2(item.revenue),
  }));
  const clients = new Map<string, { name: string; amount: number }>();
  for (const doc of todaySales) {
    const entry = clients.get(doc.contact_name) ?? { name: doc.contact_name, amount: 0 };
    entry.amount += doc.taxable_total;
    clients.set(doc.contact_name, entry);
  }
  const topClients = [...clients.values()].sort((a, b) => b.amount - a.amount).slice(0, 3).map((client) => ({
    name: client.name, amount: round2(client.amount),
  }));

  const headline = sales > 0 ? `${inr(sales)} billed, ${inr(netProfit)} net profit` : 'A quiet sales day — collections and preparation still moved forward';
  const summary = sales > 0
    ? `Today closed with ${inr(sales)} in net sales across ${todaySales.length} invoice${todaySales.length === 1 ? '' : 's'}. After ${inr(expenseTotal)} in operating expenses, net profit was ${inr(netProfit)}. ${collected > 0 ? `${inr(collected)} was collected.` : 'No payments were recorded.'}`
    : `No sales were billed today. ${collected > 0 ? `${inr(collected)} was collected and ` : ''}${inr(expenseTotal)} was spent on operating expenses. The approval queue is ready for tomorrow.`;

  const highlights = [
    topProducts[0] ? `${topProducts[0].name} was the top seller at ${inr(topProducts[0].revenue)}.` : '',
    topClients[0] ? `${topClients[0].name} was the largest client today.` : '',
    approved.length ? `${approved.length} AI operation${approved.length === 1 ? '' : 's'} approved and ${preparedDocs.length} document${preparedDocs.length === 1 ? '' : 's'} prepared.` : '',
    salesChangePct !== null ? `Sales were ${Math.abs(salesChangePct)}% ${salesChangePct >= 0 ? 'higher' : 'lower'} than yesterday.` : '',
  ].filter(Boolean);
  if (!highlights.length) highlights.push('No sales or approvals today. Tomorrow’s briefing will prioritise demand and collections.');

  const tomorrow = [
    pending.length ? `Approve ${pending.length} pending AI action${pending.length === 1 ? '' : 's'}.` : '',
    overdueReceivables > 0 ? `Collect ${inr(overdueReceivables)} in overdue receivables.` : '',
    lowStockCount > 0 ? `Replenish ${lowStockCount} low-stock product${lowStockCount === 1 ? '' : 's'}.` : '',
  ].filter(Boolean);
  if (!tomorrow.length) tomorrow.push('Keep monitoring demand and review tomorrow’s morning briefing.');

  return {
    date,
    generatedAt: new Date().toISOString(),
    headline,
    summary,
    metrics: {
      sales,
      cogs,
      expenses: expenseTotal,
      netProfit,
      collected,
      invoices: todaySales.length,
      unitsSold: round2(todaySales.reduce((sum, doc) => sum + doc.items.reduce((lineSum, item) => lineSum + item.qty, 0), 0)),
      salesChangePct,
      totalReceivables,
      overdueReceivables,
      lowStockCount,
    },
    topProducts,
    topClients,
    operations: {
      approved: approved.length,
      rejected: rejected.length,
      pending: pending.length,
      preparedDocs: preparedDocs.length,
    },
    highlights: highlights.slice(0, 5),
    tomorrow: tomorrow.slice(0, 4),
    preparedDocs,
  };
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

function json<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function query(path: string): URLSearchParams {
  return new URL(path, 'http://localhost').searchParams;
}

function body(init?: RequestInit): Record<string, any> {
  if (!init?.body) return {};
  try { return JSON.parse(String(init.body)); } catch { return {}; }
}

async function passthrough(path: string, init?: RequestInit): Promise<Response> {
  const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
  return fetch(`${base}/api${path}`, init);
}

export async function guestFetch<T>(rawPath: string, init: RequestInit = {}): Promise<T> {
  // Match routes on the pathname only; query strings are read separately.
  const path = rawPath.split('?')[0];
  const d = db();
  const q = query(rawPath);
  const b = body(init);
  const method = (init.method ?? 'GET').toUpperCase();
  const GUEST_WRITE_BLOCKED = new Set([
    '/products',
    '/products/bulk-import',
    '/stock-movements/adjustments',
    '/contacts',
    '/transactions',
    '/expenses',
    '/payments',
    '/documents',
    '/ocr/parse',
    '/ocr/save',
  ]);
  if (isGuestSession() && !['GET', 'HEAD'].includes(method) && GUEST_WRITE_BLOCKED.has(path)) {
    return json({ error: 'Guest demo mode is read-only' }, 403).json() as Promise<T>;
  }

  if (path === '/health') return passthrough(rawPath, init).then((r) => r.json()) as Promise<T>;
  if (path === '/me' && method === 'GET') {
    const profile = activeGuestProfile();
    return json({ user: { id: profile.userId, email: profile.email }, businesses: [profile.business] }).json() as Promise<T>;
  }
  if (path === '/businesses' && method === 'POST') {
    return json({ id: getGuestBusiness().id, name: getGuestBusiness().name, businessType: getGuestBusiness().business_type }).json() as Promise<T>;
  }
  if (path.startsWith('/dashboard')) return json(dashboardPayload(q.get('range') ?? 'month')).json() as Promise<T>;
  if (path === '/notifications') {
    const dash = dashboardPayload('month');
    const rows = (dash.recentActivity ?? []).filter((r) => r.status === 'overdue');
    const items = rows.map((r) => ({
      id: `overdue-${r.id}`,
      type: 'overdue' as const,
      title: `Overdue invoice ${r.reference}`,
      body: `${r.party} · ₹${Number(r.amount ?? 0).toLocaleString('en-IN')}`,
      href: '/app/transactions',
    }));
    return json({ items, unread: items.length }).json() as Promise<T>;
  }
  if (path.startsWith('/documents')) {
    if (method === 'GET' && path === '/documents') return json({ data: [] }).json() as Promise<T>;
    if (method === 'POST') return json({ data: { id: uid('doc'), name: 'Document', status: 'ready', chunks: 1, indexed: 1 } }).json() as Promise<T>;
    if (method === 'DELETE') return json({ ok: true }).json() as Promise<T>;
    return json({ data: { id: path.split('/')[2], name: 'Document', chunks: [] } }).json() as Promise<T>;
  }
  if (path === '/demo/status') return json({ hasData: true }).json() as Promise<T>;
  if (path === '/demo/data') return json({ seeded: false, invoices: d.docs.length }).json() as Promise<T>;

  if (path.startsWith('/products')) {
    if (path === '/products/bulk-import' && method === 'POST') {
      const rows = Array.isArray(b.rows) ? b.rows : [];
      for (const r of rows) {
        d.products.push({
          id: uid('prod'), business_id: getGuestBusiness().id,
          name: String(r.name ?? 'Imported product'), sku: String(r.sku ?? ''),
          category: String(r.category ?? ''), hsn_code: '', unit: String(r.unit ?? 'pcs'),
          purchase_price: round2(r.purchase_price), selling_price: round2(r.selling_price),
          gst_rate: round2(r.gst_rate), min_stock_alert: round2(r.min_stock_alert),
          current_stock: 0, avg_cost: round2(r.purchase_price), is_active: true,
          created_at: isoDaysAgo(0), updated_at: isoDaysAgo(0),
        });
      }
      return json({ data: d.products, count: rows.length }, 201).json() as Promise<T>;
    }
    if (path === '/products' && method === 'GET') {
      let list = [...d.products];
      const search = (q.get('search') ?? '').toLowerCase();
      if (search) list = list.filter((p) => p.name.toLowerCase().includes(search) || (p.sku ?? '').toLowerCase().includes(search));
      const cat = q.get('category');
      if (cat) list = list.filter((p) => p.category === cat);
      return json({ data: list }).json() as Promise<T>;
    }
    if (path === '/products' && method === 'POST') {
      const p: Product = {
        id: uid('prod'), business_id: getGuestBusiness().id,
        name: String(b.name ?? 'New product'), sku: b.sku ?? '', category: b.category ?? '',
        hsn_code: b.hsn_code ?? '', unit: b.unit ?? 'pcs',
        purchase_price: round2(b.purchase_price), selling_price: round2(b.selling_price),
        gst_rate: round2(b.gst_rate), min_stock_alert: round2(b.min_stock_alert),
        current_stock: 0, avg_cost: round2(b.purchase_price), is_active: b.is_active ?? true,
        created_at: isoDaysAgo(0), updated_at: isoDaysAgo(0),
      };
      d.products.push(p);
      return json(p, 201).json() as Promise<T>;
    }
    const match = path.match(/^\/products\/([^/]+)$/);
    if (match && method === 'PATCH') {
      const p = d.products.find((x) => x.id === match[1]);
      if (!p) throw new Error('Product not found');
      Object.assign(p, b, { updated_at: isoDaysAgo(0) });
      return json(p).json() as Promise<T>;
    }
  }

  const movementsMatch = path.match(/^\/stock-movements\/products\/([^/]+)\/movements$/);
  if (movementsMatch && method === 'GET') {
    return json({ data: d.movements.filter((m) => m.product_id === movementsMatch[1]).sort((a, b2) => b2.created_at.localeCompare(a.created_at)) }).json() as Promise<T>;
  }
  if (path === '/stock-movements/adjustments' && method === 'POST') {
    const p = d.products.find((x) => x.id === b.product_id);
    if (!p) throw new Error('Product not found');
    const qtyDelta = round2(b.qty);
    p.current_stock = round2(p.current_stock + qtyDelta);
    d.movements.unshift({
      id: uid('mv'), product_id: p.id, type: 'adjustment', qty: qtyDelta,
      unit_cost: p.avg_cost, note: b.reason ?? 'Manual adjustment', created_at: new Date().toISOString(),
    });
    return json({ data: d.movements[0] }, 201).json() as Promise<T>;
  }

  if (path.startsWith('/contacts')) {
    const contactMatch = path.match(/^\/contacts\/([^/]+)$/);
    if (contactMatch && method === 'GET') {
      const c = d.contacts.find((x) => x.id === contactMatch[1]);
      if (!c) throw new Error('Client not found');
      const bal = contactRow(c);
      const docs = d.docs.filter((x) => x.contact_id === c.id).sort((a, b2) => b2.date.localeCompare(a.date));
      const favorites = new Map<string, { name: string; qty: number; revenue: number; orders: number }>();
      const seenPerDoc = new Map<string, Set<string>>();
      for (const doc of docs) {
        const seen = seenPerDoc.get(doc.id) ?? new Set<string>();
        for (const i of doc.items) {
          const cur = favorites.get(i.product_id) ?? { name: i.product_name, qty: 0, revenue: 0, orders: 0 };
          cur.qty += i.qty; cur.revenue += i.taxable_value;
          if (!seen.has(i.product_id)) { cur.orders += 1; seen.add(i.product_id); }
          favorites.set(i.product_id, cur);
        }
        seenPerDoc.set(doc.id, seen);
      }
      const allProducts = [...favorites.values()].sort((a, b2) => b2.qty - a.qty).map((p) => ({
        ...p,
        qty: round2(p.qty), revenue: round2(p.revenue),
        avgOrderValue: p.orders ? round2(p.revenue / p.orders) : 0,
      }));
      const last = docs[0]?.date ?? null;
      const days = last ? Math.floor((Date.now() - new Date(`${last}T00:00:00`).getTime()) / 86_400_000) : 999;
      const today = isoDaysAgo(0);
      const overdueDocs = docs.filter((x) => x.balance > 0.01 && x.due_date && x.due_date < today);
      const oldestOverdueDays = overdueDocs.reduce(
        (max, x) => Math.max(max, Math.floor((new Date(`${today}T00:00:00`).getTime() - new Date(`${x.due_date}T00:00:00`).getTime()) / 86_400_000)),
        0,
      );
      return json({
        contact: {
          ...bal,
          company_name: null,
          category: 'Retailer',
          payment_terms: 'Net 30',
          credit_limit: c.credit_limit,
          address: c.billing_address,
          whatsapp: c.whatsapp ?? c.phone,
        },
        history: docs.slice(0, 25).map((x) => ({
          id: x.id,
          invoice_no: x.invoice_number,
          bill_no: x.invoice_number,
          date: x.date,
          due_date: x.due_date,
          subtotal: x.taxable_total,
          taxable_total: x.taxable_total,
          tax_total: x.tax_total,
          total: x.total,
          amount_paid: x.amount_paid,
          balance: x.balance,
          status: x.status,
          itemCount: x.items.length,
          items: x.items.map((i) => ({
            product_name: i.product_name, qty: i.qty, rate: i.rate,
            taxable_value: i.taxable_value, line_total: i.line_total, gst_rate: i.gst_rate,
          })),
        })),
        ledger: [],
        favoriteSkus: allProducts.slice(0, 5),
        allProducts,
        averageOrderValue: docs.length ? round2(docs.reduce((a, x) => a + x.total, 0) / docs.length) : 0,
        lifetimeValue: bal.balance_value,
        lastOrderDate: last,
        churnRisk: days > 30 ? 'high' : days > 15 ? 'medium' : 'low',
        daysSinceLastOrder: days === 999 ? null : days,
        averageDaysLate: null,
        paymentsAnalyzed: 0,
        onTimePayments: 0,
        overdueDocuments: overdueDocs.length,
        oldestOverdueDays,
      }).json() as Promise<T>;
    }
    if (path === '/contacts' && method === 'GET') {
      let list = d.contacts.map(contactRow);
      const t = q.get('type');
      if (t && t !== 'all') list = list.filter((c) => c.type === t);
      return json({ data: list }).json() as Promise<T>;
    }
    if (path === '/contacts' && method === 'POST') {
      const c: Contact = {
        id: uid('cont'), type: b.type === 'supplier' ? 'supplier' : 'customer',
        name: String(b.name ?? 'New contact'), phone: b.phone ?? null, email: b.email ?? null,
        gstin: b.gstin ?? null, state: b.state ?? null, billing_address: b.address ?? null,
        credit_limit: 0, created_at: isoDaysAgo(0),
      };
      d.contacts.push(c);
      return json(c, 201).json() as Promise<T>;
    }
  }

  if (path.startsWith('/transactions')) {
    if (path === '/transactions' && method === 'GET') {
      let list = d.docs.map(transactionRow);
      const t = q.get('type');
      if (t && t !== 'all') list = list.filter((x) => x.type === t);
      return json({ data: list, type: t ?? 'all' }).json() as Promise<T>;
    }
    if (path === '/transactions' && method === 'POST') {
      const type = b.type === 'purchase' ? 'purchase' : 'sale';
      const contact = d.contacts.find((c) => c.id === b.contact_id);
      if (!contact) throw new Error('Contact not found');
      const items: DocItem[] = (b.items ?? []).map((item: any) => {
        const p = d.products.find((x) => x.id === item.product_id);
        if (!p) throw new Error('Product not found');
        const qv = round2(item.qty);
        const rate = round2(item.unit_price);
        const taxable = round2(qv * rate * (1 - round2(item.discount_pct ?? 0) / 100));
        const gstRate = round2(item.gst_rate);
        return {
          id: uid('item'), product_id: p.id, product_name: p.name, qty: qv, rate,
          taxable_value: taxable, line_total: round2(taxable * (1 + gstRate / 100)),
          unit_cost: p.avg_cost, gst_rate: gstRate,
        };
      });
      const taxableTotal = round2(items.reduce((a, i) => a + i.taxable_value, 0));
      const taxTotal = round2(items.reduce((a, i) => a + i.taxable_value * i.gst_rate / 100, 0));
      const total = round2(taxableTotal + taxTotal + round2(b.transport_cost ?? 0));
      const paid = round2(b.paid_amount ?? 0);
      const due = b.due_date ?? isoDaysAhead(15);
      const doc: Doc = {
        id: uid('doc'), type,
        invoice_number: `${type === 'sale' ? 'INV' : 'PUR'}/2026-27/${String(++d.seq).padStart(4, '0')}`,
        contact_id: contact.id, contact_name: contact.name,
        date: isoDaysAgo(0), due_date: due,
        status: paid >= total ? 'paid' : paid > 0 ? 'partial' : 'sent',
        taxable_total: taxableTotal, tax_total: taxTotal, total,
        amount_paid: paid, balance: round2(total - paid),
        items, notes: b.notes ?? null, created_at: new Date().toISOString(),
      };
      d.docs.unshift(doc);
      for (const i of items) {
        const p = d.products.find((x) => x.id === i.product_id)!;
        p.current_stock = round2(p.current_stock + (type === 'purchase' ? i.qty : -i.qty));
        d.movements.unshift({
          id: uid('mv'), product_id: p.id, type, qty: type === 'purchase' ? i.qty : -i.qty,
          unit_cost: i.unit_cost, note: doc.invoice_number, created_at: doc.created_at,
        });
      }
      if (type === 'sale' && round2(b.transport_cost ?? 0) > 0) {
        d.expenses.unshift({
          id: uid('exp'), category: 'transport', amount: round2(b.transport_cost),
          vendor: null, expense_date: isoDaysAgo(0), payment_mode: 'cash',
          notes: `Freight outward: ${doc.invoice_number}`, created_at: doc.created_at,
        });
      }
      return json({ type, id: doc.id, invoice_number: doc.invoice_number }, 201).json() as Promise<T>;
    }
    const match = path.match(/^\/transactions\/([^/]+)$/);
    if (match && method === 'GET') {
      const doc = d.docs.find((x) => x.id === match[1]);
      if (!doc) throw new Error('Transaction not found');
      return json({
        ...doc,
        contact: d.contacts.find((c) => c.id === doc.contact_id) ?? null,
        subtotal: doc.taxable_total,
        transport_cost: doc.type === 'purchase' ? 0 : 0,
      }).json() as Promise<T>;
    }
  }

  if (path.startsWith('/expenses')) {
    if (path === '/expenses' && method === 'GET') {
      return json({ data: [...d.expenses].sort((a, b2) => b2.expense_date.localeCompare(a.expense_date)) }).json() as Promise<T>;
    }
    if (path === '/expenses' && method === 'POST') {
      const e: Expense = {
        id: uid('exp'), category: String(b.category ?? 'misc'), amount: round2(b.amount),
        vendor: b.vendor ?? null, expense_date: b.expense_date ?? isoDaysAgo(0),
        payment_mode: b.payment_mode ?? 'cash', notes: b.description ?? null,
        created_at: new Date().toISOString(),
      };
      d.expenses.unshift(e);
      return json(e, 201).json() as Promise<T>;
    }
    if (path === '/expenses/finance') {
      const sales = round2(d.docs.filter((x) => x.type === 'sale' && x.status !== 'cancelled').reduce((a, x) => a + x.taxable_total, 0));
      const cogs = round2(d.docs.filter((x) => x.type === 'sale' && x.status !== 'cancelled').reduce((a, x) => a + x.items.reduce((s, i) => s + i.qty * i.unit_cost, 0), 0));
      const op = round2(d.expenses.filter((e) => e.category !== 'raw_material').reduce((a, e) => a + e.amount, 0));
      const gross = round2(sales - cogs);
      const net = round2(gross - op);
      return json({
        grossSales: sales, cogs, grossProfit: gross, operatingExpenses: op,
        freightIn: 0, netProfit: net,
        marginPct: sales > 0 ? round2((net / sales) * 100) : 0,
      }).json() as Promise<T>;
    }
  }

  if (path === '/payments' && method === 'POST') {
    const contact = d.contacts.find((c) => c.id === b.contact_id);
    if (!contact) throw new Error('Contact not found');
    let remaining = round2(b.amount);
    const docs = d.docs
      .filter((x) => x.contact_id === contact.id && x.balance > 0.01 && x.type === (contact.type === 'supplier' ? 'purchase' : 'sale'))
      .sort((a, b2) => a.date.localeCompare(b2.date));
    let allocated = 0;
    for (const doc of docs) {
      if (remaining <= 0) break;
      const pay = round2(Math.min(remaining, doc.balance));
      doc.amount_paid = round2(doc.amount_paid + pay);
      doc.balance = round2(doc.balance - pay);
      doc.status = doc.balance <= 0.01 ? 'paid' : 'partial';
      remaining = round2(remaining - pay);
      allocated += 1;
    }
    return json({ applied: round2(b.amount) - remaining, allocated, capped: remaining > 0 }).json() as Promise<T>;
  }

  if (path === '/ai/operator' && method === 'GET') {
    return json(guestOperatorSnapshot()).json() as Promise<T>;
  }
  const operatorAction = path.match(/^\/ai\/operator\/actions\/([^/]+)\/(approve|reject)$/);
  if (operatorAction && method === 'POST') {
    if (operatorAction[2] === 'reject') {
      const operation = d.operations.find((item) => item.id === operatorAction[1]);
      if (!operation) throw new Error('AI action not found');
      if (operation.status !== 'pending') throw new Error('This action has already been handled');
      operation.status = 'rejected';
      return json({ ok: true, snapshot: guestOperatorSnapshot() }).json() as Promise<T>;
    }
    const operation = guestApproveOperation(d, operatorAction[1]);
    return json({ ok: true, preparedDocs: operation.preparedDocs, snapshot: guestOperatorSnapshot() }).json() as Promise<T>;
  }
  if (path === '/ai/operator/report' && method === 'GET') {
    return json(guestDayReport(q.get('date') ?? isoDaysAgo(0))).json() as Promise<T>;
  }

  if (path.startsWith('/ai')) {
    if (path === '/ai/history' && method === 'GET') return json({ data: d.chat }).json() as Promise<T>;
    if (path === '/ai/history' && method === 'DELETE') { d.chat = []; return json({ ok: true }).json() as Promise<T>; }
    if (path === '/ai/baseline') {
      const map = new Map<string, { id: string; name: string; units_sold: number; revenue: number; cogs: number }>();
      for (const doc of d.docs.filter((x) => x.type === 'sale' && x.status !== 'cancelled')) {
        for (const i of doc.items) {
          const cur = map.get(i.product_id) ?? { id: i.product_id, name: i.product_name, units_sold: 0, revenue: 0, cogs: 0 };
          cur.units_sold += i.qty; cur.revenue += i.taxable_value; cur.cogs += i.qty * i.unit_cost;
          map.set(i.product_id, cur);
        }
      }
      const products = [...map.values()].map((p) => ({
        ...p, units_sold: round2(p.units_sold), revenue: round2(p.revenue), cogs: round2(p.cogs),
        gross_profit: round2(p.revenue - p.cogs),
        margin_pct: p.revenue > 0 ? round2(((p.revenue - p.cogs) / p.revenue) * 100) : 0,
      }));
      const totals = products.reduce((a, p) => ({ units: a.units + p.units_sold, revenue: a.revenue + p.revenue, cogs: a.cogs + p.cogs }), { units: 0, revenue: 0, cogs: 0 });
      return json({
        period: 'guest-preview', products,
        totals: { units_sold: round2(totals.units), revenue: round2(totals.revenue), cogs: round2(totals.cogs), gross_profit: round2(totals.revenue - totals.cogs) },
      }).json() as Promise<T>;
    }
    if (path === '/ai/chat' && method === 'POST') {
      const qText = String(b.message ?? '');
      d.chat.push({ id: uid('msg'), role: 'user', content: qText, created_at: new Date().toISOString() });
      const context = guestAssistantContext();
      const history = d.chat
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .slice(-12, -1)
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));
      let answer = '';
      try {
        const result = await realAssistant({ message: qText, history, businessContext: context });
        answer = String(result.answer ?? '').trim();
      } catch {
        answer = '';
      }
      if (!answer) answer = localGeneralFallback(qText, context);
      d.chat.push({ id: uid('msg'), role: 'assistant', content: answer, created_at: new Date().toISOString() });
      return json({ answer }).json() as Promise<T>;
    }
    if (path === '/ai/what-if' && method === 'POST') {
      return json({ answer: `Guest preview: with the selected changes, projected gross profit is **${inr(b.simulated?.gross_profit ?? 0)}** against **${inr(b.current?.gross_profit ?? 0)}** today. Connect Supabase for a grounded analysis.` }).json() as Promise<T>;
    }
    if (path === '/ai/voice-command' && method === 'POST') {
      const transcript = String(b.transcript ?? '').trim();
      const lower = transcript.toLowerCase();
      const hasHi = /[\u0900-\u097F]/.test(transcript);
      const lang: 'hi' | 'en' | 'hinglish' = hasHi && /[a-z]/i.test(transcript) ? 'hinglish' : hasHi ? 'hi' : 'en';
      const dash = dashboardPayload('month');
      const executed_actions: Array<{ type: string; label: string; status: 'ok' | 'error' | 'pending_confirmation'; data?: unknown }> = [];
      const ui_commands: Array<{ type: string; payload?: Record<string, unknown> }> = [];

      const reply = (spoken: string, display: string) => json({
        spoken_response: spoken,
        display_markdown: display,
        language: lang,
        executed_actions,
        ui_commands,
        transcript,
      }).json() as Promise<T>;

      if (!transcript) {
        if (b.audioBase64) {
          return reply(
            lang === 'en'
              ? 'I received your voice message. Guest demo mode supports typed commands and browser speech recognition; live audio transcription needs the real backend. Please type your command or try again.'
              : 'Mujhe aapka voice message mila. Guest demo me typed commands aur browser speech recognition support hota hai; live audio transcription ke liye real backend chahiye. Kripya command type karein ya dobara bolein.',
            'Voice audio received in guest demo mode. Live Gemini audio transcription is available when signed in with the real backend configured.',
          );
        }
        return reply(lang === 'en' ? 'I did not catch that. Please try again.' : 'Mujhe aapki baat samajh nahi aayi. Kripya dobara boliye.', 'No command received.');
      }

      // Navigation
      if (/(dashboard|home|overview|डैशबोर्ड)/i.test(lower)) { ui_commands.push({ type: 'navigate', payload: { route: '/app/dashboard' } }); executed_actions.push({ type: 'navigate', label: 'Navigated to dashboard', status: 'ok' }); return reply(lang === 'en' ? 'Opening dashboard.' : 'Dashboard khol raha hoon.', 'Navigated to dashboard.'); }
      if (/(inventory|stock|स्टॉक|इन्वेंटरी)/i.test(lower)) {
        const low = d.products.filter((p) => p.current_stock <= p.min_stock_alert);
        const wantLow = /(low|kam|कम)/i.test(lower);
        ui_commands.push({ type: 'navigate', payload: { route: '/app/inventory', filters: wantLow ? { status: 'low_stock' } : {} } });
        executed_actions.push({ type: 'navigate', label: 'Navigated to inventory', status: 'ok' });
        return reply(lang === 'en' ? `You have ${low.length} low stock items. Opening inventory.` : `${low.length} products low stock par hain. Inventory khol raha hoon.`, `## Inventory\n- Total products: **${d.products.length}**\n- Low stock: **${low.length}**\n${low.slice(0,6).map((p)=>`- ${p.name}: ${p.current_stock} (min ${p.min_stock_alert})`).join('\n') || '- All stocked well'}`);
      }
      if (/(client|customer|crm|ग्राहक|कस्टमर)/i.test(lower)) { ui_commands.push({ type: 'navigate', payload: { route: '/app/clients' } }); executed_actions.push({ type: 'navigate', label: 'Navigated to clients', status: 'ok' }); return reply(lang === 'en' ? 'Opening clients.' : 'Clients page khol raha hoon.', 'Navigated to clients.'); }
      if (/(transaction|invoice|sale|purchase|बिक्री|खरीद|ट्रांजैक्शन)/i.test(lower)) { ui_commands.push({ type: 'navigate', payload: { route: '/app/transactions' } }); executed_actions.push({ type: 'navigate', label: 'Navigated to transactions', status: 'ok' }); return reply(lang === 'en' ? 'Opening transactions.' : 'Transactions page khol raha hoon.', 'Navigated to transactions.'); }
      if (/(report|export|रिपोर्ट)/i.test(lower)) { ui_commands.push({ type: 'navigate', payload: { route: '/app/reports' } }); executed_actions.push({ type: 'navigate', label: 'Navigated to reports', status: 'ok' }); return reply(lang === 'en' ? 'Opening reports.' : 'Reports page khol raha hoon.', 'Navigated to reports.'); }
      if (/(automation|reminder|ऑटोमेशन)/i.test(lower)) { ui_commands.push({ type: 'navigate', payload: { route: '/app/automations' } }); executed_actions.push({ type: 'navigate', label: 'Navigated to automations', status: 'ok' }); return reply(lang === 'en' ? 'Opening automations.' : 'Automations page khol raha hoon.', 'Navigated to automations.'); }

      // Theme
      if (/(dark|light|theme|थीम)/i.test(lower)) { ui_commands.push({ type: 'toggle_theme' }); executed_actions.push({ type: 'toggle_theme', label: 'Toggled theme', status: 'ok' }); return reply(lang === 'en' ? 'Toggling theme.' : 'Theme change kar raha hoon.', 'Toggled theme.'); }

      // Profit / revenue
      if (/(profit|revenue|sales|kamai|munafa|मुनाफा|रेवेन्यू|business kaisa)/i.test(lower)) {
        executed_actions.push({ type: 'query_business_data', label: 'Fetched profit summary', status: 'ok' });
        return reply(
          lang === 'en' ? `This month's revenue is ${inr(dash.kpis.revenue)} and net profit is ${inr(dash.kpis.netProfit)}.` : `Is mahine revenue ${inr(dash.kpis.revenue)} aur net profit ${inr(dash.kpis.netProfit)} hai.`,
          `## Profit Summary\n| Metric | Value |\n|---|---:|\n| Revenue | ${inr(dash.kpis.revenue)} |\n| Net Profit | ${inr(dash.kpis.netProfit)} |\n| Expenses | ${inr(dash.kpis.expenses)} |\n| Margin | ${dash.kpis.marginPct}% |`
        );
      }

      // Dues / outstanding
      if (/(due|dues|outstanding|baaki|baki|pending payment|receivable|उधार|बकाया)/i.test(lower)) {
        const named = d.contacts.find((c) => lower.includes(c.name.toLowerCase().split(' ')[0].toLowerCase()));
        const rows = (named ? [contactRow(named)] : d.contacts.filter((c) => c.type === 'customer').map((c) => contactRow(c))).filter((c) => c.outstanding > 0).sort((a,b2)=>b2.outstanding-a.outstanding).slice(0,6);
        ui_commands.push({ type: 'navigate', payload: { route: '/app/clients' } });
        executed_actions.push({ type: 'query_business_data', label: 'Fetched client dues', status: 'ok' });
        const top = rows[0];
        return reply(
          top ? (lang === 'en' ? `${top.name} has ${inr(top.outstanding)} pending.` : `${top.name} par ${inr(top.outstanding)} baaki hai.`) : (lang === 'en' ? 'No pending dues found.' : 'Koi pending dues nahi mila.'),
          `## Pending Dues\n${rows.map((c)=>`- **${c.name}**: ${inr(c.outstanding)}`).join('\n') || '- No pending dues'}`
        );
      }

      // Top products
      if (/(top product|best product|sabse zyada|सबसे ज्यादा|highest margin)/i.test(lower)) {
        const top = [...d.products].sort((a,b2)=> (b2.selling_price-b2.purchase_price) - (a.selling_price-a.purchase_price)).slice(0,5);
        executed_actions.push({ type: 'query_business_data', label: 'Fetched top products', status: 'ok' });
        return reply(lang === 'en' ? `Top product by margin is ${top[0]?.name || 'not available'}.` : `Sabse achha margin ${top[0]?.name || 'available nahi'} par hai.`, `## Top Products\n${top.map((p)=>`- **${p.name}**: margin ${inr(p.selling_price-p.purchase_price)} | stock ${p.current_stock}`).join('\n')}`);
      }

      // Expense log
      if (/(expense|kharcha|खर्चा|transport|rent|electricity|salary|packaging)/i.test(lower)) {
        const amtMatch = transcript.match(/(\d[\d,]*(?:\.\d+)?)/);
        if (amtMatch && /(add|log|daal|dala|likh|record|kharcha|खर्च)/i.test(lower)) {
          const amount = Number(amtMatch[1].replace(/,/g, ''));
          const cat = /rent/i.test(lower) ? 'rent' : /electric/i.test(lower) ? 'electricity' : /salary|salar/i.test(lower) ? 'salary' : /packag/i.test(lower) ? 'packaging' : /transport/i.test(lower) ? 'transport' : 'other';
          d.expenses.unshift({ id: uid('exp'), category: cat, amount: round2(amount), vendor: null, expense_date: isoDaysAgo(0), payment_mode: 'cash', notes: 'Added via voice (guest)', created_at: new Date().toISOString() } as any);
          ui_commands.push({ type: 'invalidate', payload: { keys: ['dashboard', 'expenses'] } });
          executed_actions.push({ type: 'log_expense', label: `Logged expense ${inr(amount)} (${cat})`, status: 'ok' });
          return reply(lang === 'en' ? `Logged ${inr(amount)} ${cat} expense.` : `${inr(amount)} ka ${cat} expense add kar diya.`, `✅ **Expense logged**\n- Amount: ${inr(amount)}\n- Category: ${cat}`);
        }
        ui_commands.push({ type: 'navigate', payload: { route: '/app/finance' } });
        executed_actions.push({ type: 'navigate', label: 'Navigated to expenses', status: 'ok' });
        return reply(lang === 'en' ? 'Opening expenses.' : 'Expenses page khol raha hoon.', 'Navigated to expenses.');
      }

      // Reminder draft
      if (/(remind|reminder|yaad dil|याद दिला|whatsapp)/i.test(lower)) {
        const contact = d.contacts.find((c) => lower.includes(c.name.toLowerCase().split(' ')[0].toLowerCase())) || d.contacts.find((c) => c.type === 'customer');
        const row = contact ? contactRow(contact) : null;
        const due = row?.outstanding ?? 0;
        if (row) {
          ui_commands.push({ type: 'draft_reminder', payload: { clientId: row.id, clientName: row.name, phone: (contact as any).phone, amount: due, messageHi: `Namaste ${row.name} ji, aapka ${inr(due)} ka payment pending hai. Kripya jaldi payment kar dein. Dhanyavaad.`, messageEn: `Hello ${row.name}, your pending payment of ${inr(due)} is due. Please pay at your convenience. Thank you.` } });
          executed_actions.push({ type: 'draft_reminder', label: `Drafted reminder for ${row.name}`, status: 'ok' });
          return reply(lang === 'en' ? `Drafted WhatsApp reminder for ${row.name}.` : `${row.name} ke liye WhatsApp reminder draft kar diya.`, `## Reminder Draft\n- Client: **${row.name}**\n- Due: ${inr(due)}`);
        }
      }

      // Help / greeting
      if (/(hello|hi|namaste|hey|kaise ho|क्या कर सकते)/i.test(lower)) {
        return reply(lang === 'en' ? 'Hello! I can help with dashboard, stock, dues, profit, expenses, reminders, and navigation.' : 'Namaste! Main dashboard, stock, dues, profit, expenses, reminders aur navigation mein aapki madad kar sakta hoon.', '## I can help with\n- Profit/revenue summary\n- Low stock / inventory\n- Client dues / reminders\n- Add expense by voice\n- Navigate dashboard pages\n- Toggle theme');
      }

      executed_actions.push({ type: 'query_business_data', label: 'Guest preview response', status: 'ok' });
      return reply(
        lang === 'en'
          ? `I heard: "${transcript}". I can help with profit, stock, dues, expenses, reminders, and navigation. For full live AI control, connect Supabase and Gemini.`
          : `Maine suna: "${transcript}". Main profit, stock, dues, expenses, reminders aur navigation mein madad kar sakta hoon. Full live AI control ke liye Supabase aur Gemini connect karein.`,
        `**Guest voice preview**\n\nYou said: ${transcript}\n\nTry:\n- "Is mahine ka profit kitna hai?"\n- "Show low stock"\n- "Sharma Traders ka pending balance"\n- "Transport ka 2500 kharcha add kar do"\n- "Draft reminder for Sharma Traders"\n- "Dashboard kholo"`
      );
    }
  }

  if (path.startsWith('/reports')) {
    const type = q.get('type') ?? 'profit-loss';
    const end = q.get('end_date') ?? isoDaysAgo(0);
    const start = q.get('start_date') ?? `${new Date().getFullYear()}-04-01`;
    return json(reportPayload(type, start, end, q.get('category') ?? '')).json() as Promise<T>;
  }

  if (path === '/ocr/parse' && method === 'POST') {
    const p = d.products[0];
    return json({
      supplier_name: SUPPLIER_NAMES[0], date: isoDaysAgo(0),
      lines: [{ product_name: p.name, quantity: 2, unit: 'pcs', unit_price: p.selling_price, gst_rate: p.gst_rate }],
      total_amount: round2(2 * p.selling_price * 1.05), notes: 'Guest preview extraction',
      contact_id: d.contacts.find((c) => c.type === 'supplier')?.id ?? null,
    }).json() as Promise<T>;
  }
  if (path === '/ocr/save' && method === 'POST') {
    return json({ id: uid('doc'), bill_no: `PUR/2026-27/${d.seq + 1}`, count: (b.lines ?? []).length }, 201).json() as Promise<T>;
  }

  if (path.startsWith('/automations')) {
    if (path.startsWith('/automations/reminders')) {
      const filter = String(query(path).get('client') ?? '').toLowerCase();
      const customers = d.contacts.filter((c) => c.type === 'customer');
      const reminders = customers.map((c) => {
        const bal = contactRow(c);
        const bills = d.docs.filter((x) => x.contact_id === c.id && x.balance > 0.01);
        return {
          client: c.name, phone: c.phone,
          outstanding: bal.outstanding, overdueDays: bal.oldest_days,
          invoices: bills.slice(0, 4).map((x) => ({ invoice_no: x.invoice_number, balance: x.balance })),
          message: `Namaste ${c.name}, a gentle reminder that invoice(s) ${bills.slice(0, 4).map((x) => `#${x.invoice_number}`).join(', ')} for ${inr(bal.outstanding)} are pending. Kindly arrange payment at your earliest convenience. Thank you!`,
        };
      }).filter((r) => r.outstanding > 0 && r.overdueDays > 0 && (!filter || r.client.toLowerCase().includes(filter))).slice(0, 10);
      return json({ reminders, generatedAt: new Date().toISOString() }).json() as Promise<T>;
    }
    if (path.startsWith('/automations/restock')) {
      const items = d.products.filter((p) => p.current_stock <= p.min_stock_alert).map((p) => ({
        product: p.name, sku: p.sku, unit: p.unit, onHand: p.current_stock,
        minAlert: p.min_stock_alert, unitsSold30d: 18,
        suggestedQty: Math.max(p.min_stock_alert * 2, 20),
        estimatedCost: round2(Math.max(p.min_stock_alert * 2, 20) * p.avg_cost),
      }));
      const totalCost = round2(items.reduce((a, i) => a + i.estimatedCost, 0));
      return json({
        items, totalCost,
        supplier: d.contacts.find((c) => c.type === 'supplier') ?? null,
        draft: { title: `Draft Purchase Order — ${isoDaysAgo(0)}`, lines: items.map((i) => `${i.product}: ${i.suggestedQty} ${i.unit}`), totalCost },
        narrative: `${items.length} products are below reorder level. Prioritise ${items[0]?.product ?? 'fast movers'} and budget approximately ${inr(totalCost)}.`,
      }).json() as Promise<T>;
    }
    if (path.startsWith('/automations/digest')) {
      const dash = dashboardPayload('month');
      const digest = `## Weekly CEO Digest\n- Revenue: **${inr(dash.kpis.revenue)}** with net profit of **${inr(dash.kpis.netProfit)}**.\n- ${dash.inventoryHealth?.lowStockCount ?? 0} products need restocking.\n- Overdue collections: **${inr(dash.kpis.overdueOutstanding)}**.\n\n**Actions:** 1) Send the AI-drafted reminders. 2) Approve the restock purchase order.`;
      return json({ digest, facts: dash.kpis, generatedAt: new Date().toISOString() }).json() as Promise<T>;
    }
  }

  if (path.startsWith('/ai/rag-status')) {
    return json({ configured: Boolean(import.meta.env.VITE_GEMINI_KEY), indexedChunks: 0, message: 'Guest preview — RAG uses seeded data.' }).json() as Promise<T>;
  }

  // Unknown paths fall through to the real API (health, future endpoints).
  const response = await passthrough(rawPath, init);
  const text = await response.text();
  if (!response.ok) throw new Error(text || `Request failed (${response.status})`);
  return (text ? JSON.parse(text) : null) as T;
}
