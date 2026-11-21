import type { SupabaseClient } from '@supabase/supabase-js';
import { localISODate } from './date';
import { computeLine, round2 } from './money';

/** Deterministic LCG so demo data is stable. */
function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

const rnd = makeRng(1713);

const dateDaysAgo = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return localISODate(d);
};

const PRODUCTS = [
  { name: 'Elastic Cord 5mm', category: 'Packaging', unit: 'pcs', purchase: 118, selling: 242, minStock: 8 },
  { name: 'Elastic Cord 8mm', category: 'Packaging', unit: 'pcs', purchase: 136, selling: 274, minStock: 8 },
  { name: 'Elastic Cord 12mm', category: 'Packaging', unit: 'pcs', purchase: 152, selling: 306, minStock: 6 },
  { name: 'Jute Bags 10L', category: 'Fresh Produce', unit: 'pcs', purchase: 46, selling: 91, minStock: 10 },
  { name: 'Jute Bags 20L', category: 'Fresh Produce', unit: 'pcs', purchase: 58, selling: 116, minStock: 10 },
  { name: 'Packaging Tape 100m Roll', category: 'Packaging', unit: 'rolls', purchase: 62, selling: 130, minStock: 8 },
  { name: 'Stretch Film 50m', category: 'Packaging', unit: 'rolls', purchase: 71, selling: 143, minStock: 8 },
  { name: 'Warehouse Stretch Wrap', category: 'Packaging', unit: 'rolls', purchase: 88, selling: 175, minStock: 7 },
  { name: 'Box Sets (3pc)', category: 'Packaging', unit: 'boxes', purchase: 55, selling: 110, minStock: 6 },
  { name: 'Contactless Payment Tags', category: 'Inventory', unit: 'pcs', purchase: 475, selling: 950, minStock: 3 },
];

const CUSTOMERS = [
  'Alfa Traders, Delhi',
  'Beta Wholesale, Mumbai',
  'Gamma Superstore, Chennai',
  'Delta Depots, Bangalore',
  'Epsilon Textiles, Pune',
  'Zeta Importers, Ahmedabad',
  'Eta Fashions, Jaipur',
  'Theta Traders, Hyderabad',
  'Iota Superstore, Kochi',
  'Kappa Industry, Chandigarh',
];

const SUPPLIERS = [
  'Sunrise Packaging Works, Tamil Nadu',
  'Bharat Plastics Pvt Ltd, Maharashtra',
  'Delta Textiles, Gujarat',
  'Omega Traders, Rajasthan',
  'Epsilon Imports, Karnataka',
];

const EXPENSES: Array<{ category: string; amount: number; daysAgo: number }> = [
  { category: 'rent', amount: 14500, daysAgo: 72 },
  { category: 'electricity', amount: 6820, daysAgo: 64 },
  { category: 'salary', amount: 38500, daysAgo: 80 },
  { category: 'transport', amount: 9210, daysAgo: 58 },
  { category: 'packaging', amount: 6250, daysAgo: 51 },
  { category: 'marketing', amount: 5180, daysAgo: 69 },
  { category: 'other', amount: 4830, daysAgo: 45 },
];

async function insertProducts(admin: SupabaseClient, businessId: string) {
  const rows = PRODUCTS.map((p) => ({
    business_id: businessId,
    name: p.name,
    category: p.category,
    unit: p.unit,
    purchase_price: p.purchase,
    selling_price: p.selling,
    avg_cost: round2(p.purchase + rnd() * 30 - 15),
    min_stock_alert: p.minStock,
    current_stock: p.minStock + Math.floor(rnd() * 50) + 5,
    is_active: true,
  }));
  const { data, error } = await admin.from('products').insert(rows).select('id, name, avg_cost');
  if (error || !data) throw new Error(`products: ${error?.message ?? 'unknown'}`);
  return data;
}

async function insertContacts(admin: SupabaseClient, businessId: string) {
  const rows = [
    ...CUSTOMERS.map((name, i) => ({
      business_id: businessId,
      type: 'customer' as const,
      name: `${name.split(',')[0]}-${i + 1}`,
      city: name.split(',')[1]?.trim() ?? 'Multiple cities',
    })),
    ...SUPPLIERS.map((name, i) => ({
      business_id: businessId,
      type: 'supplier' as const,
      name: `${name.split(',')[0]}-${i + 1}`,
      city: name.split(',')[1]?.trim() ?? 'Multiple cities',
    })),
  ];
  const { data, error } = await admin.from('contacts').insert(rows).select('id, type');
  if (error || !data) throw new Error(`contacts: ${error?.message ?? 'unknown'}`);
  return data;
}

async function insertInvoices(
  admin: SupabaseClient,
  businessId: string,
  products: Array<{ id: string; name: string; avg_cost: number }>,
  customerIds: string[],
) {
  const drafts: Array<Record<string, unknown>> = [];
  const pendingItems: Array<{
    invoiceIndex: number;
    product: { id: string; name: string; avg_cost: number };
    line: ReturnType<typeof computeLine>;
    qty: number;
    rate: number;
    gstRate: number;
  }> = [];
  for (let day = 90; day >= 1; day--) {
    const date = dateDaysAgo(day);
    const product = products[Math.floor(rnd() * products.length)];
    const selling = PRODUCTS.find((p) => p.name === product.name)?.selling ?? 150;
    const qty = 1 + Math.floor(rnd() * 4);
    const rate = round2(selling * (1 + rnd() * 0.05));
    const gstRate = rnd() < 0.15 ? 12 : 18;
    const line = computeLine({ qty, rate, discountPct: 0, gstRate, unitCost: product.avg_cost }, false);
    const roll = rnd();
    const status = roll < 0.2 ? 'paid' : roll < 0.45 ? 'partial' : 'sent';
    const amountPaid = status === 'paid' ? line.lineTotal : status === 'partial' ? round2(line.lineTotal * 0.4) : 0;
    drafts.push({
      business_id: businessId,
      invoice_no: `DEMO-${String(90 - day + 1).padStart(3, '0')}`,
      contact_id: customerIds[Math.floor(rnd() * customerIds.length)],
      date,
      due_date: date,
      status,
      place_of_supply: 'DL',
      subtotal: line.gross,
      discount_total: line.discountAmount,
      taxable_total: line.taxableValue,
      cgst_total: line.cgst,
      sgst_total: line.sgst,
      igst_total: line.igst,
      tax_total: line.tax,
      total: line.lineTotal,
      amount_paid: amountPaid,
      balance: round2(line.lineTotal - amountPaid),
      notes: `Seeded invoice ${90 - day + 1}`,
    });
    pendingItems.push({ invoiceIndex: drafts.length - 1, product, line, qty, rate, gstRate });
  }

  // Insert parents first, then link each line to its real invoice id. The
  // original seeder inserted items without invoice_id, which always failed the
  // NOT NULL constraint and left the demo button broken.
  const { data: inserted, error: invErr } = await admin
    .from('invoices')
    .insert(drafts)
    .select('id, invoice_no');
  if (invErr || !inserted) throw new Error(`invoices: ${invErr?.message ?? 'unknown'}`);

  const items = pendingItems.map(({ invoiceIndex, product, line, qty, rate, gstRate }) => ({
    business_id: businessId,
    invoice_id: inserted[invoiceIndex].id,
    product_id: product.id,
    description: product.name,
    qty,
    unit: 'pcs',
    rate,
    discount_pct: 0,
    discount_amount: line.discountAmount,
    taxable_value: line.taxableValue,
    gst_rate: gstRate,
    cgst_amount: line.cgst,
    sgst_amount: line.sgst,
    igst_amount: line.igst,
    tax_amount: line.tax,
    line_total: line.lineTotal,
    unit_cost: product.avg_cost,
  }));
  const { error: itemErr } = await admin.from('invoice_items').insert(items);
  if (itemErr) throw new Error(`invoice_items: ${itemErr.message}`);
}

export async function seedDemoData(
  admin: SupabaseClient,
  businessId: string,
): Promise<{ products: number; customers: number; suppliers: number; invoices: number; expenses: number }> {
  const products = await insertProducts(admin, businessId);
  const contacts = await insertContacts(admin, businessId);
  const customerIds = contacts.filter((c) => c.type === 'customer').map((c) => c.id);
  await insertInvoices(admin, businessId, products, customerIds);
  const { error: expErr } = await admin.from('expenses').insert(
    EXPENSES.map(({ daysAgo, ...e }) => ({
      business_id: businessId,
      ...e,
      expense_date: dateDaysAgo(daysAgo),
    })),
  );
  if (expErr) throw new Error(`expenses: ${expErr.message}`);
  const supplierCount = contacts.filter((c) => c.type === 'supplier').length;
  return {
    products: products.length,
    customers: customerIds.length,
    suppliers: supplierCount,
    invoices: 90,
    expenses: EXPENSES.length,
  };
}
