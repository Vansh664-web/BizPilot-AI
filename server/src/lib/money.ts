/**
 * Money helpers. All arithmetic happens in the API; the browser only displays.
 * Amounts are rounded to paise (2dp) except document totals, which round to the rupee.
 */

export const round2 = (value: number): number => {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
};

export const round4 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 10000) / 10000;

export const roundRupee = (value: number): number => Math.round(value);

export interface GstSplit {
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
}

/**
 * Splits GST into CGST+SGST (intra-state) or IGST (inter-state).
 * CGST is rounded first so that cgst + sgst always equals the tax exactly.
 */
export function splitGst(taxableValue: number, gstRatePercent: number, interState: boolean): GstSplit {
  const tax = round2((taxableValue * gstRatePercent) / 100);

  if (interState) {
    return { cgst: 0, sgst: 0, igst: tax, tax };
  }

  const cgst = round2(tax / 2);
  const sgst = round2(tax - cgst);
  return { cgst, sgst, igst: 0, tax };
}

export interface LineInput {
  qty: number;
  rate: number;
  /** Percentage discount on the gross line value. */
  discountPct?: number;
  gstRate: number;
  /** Moving-average cost at the time of sale; used for COGS. */
  unitCost?: number;
}

export interface ComputedLine {
  gross: number;
  discountAmount: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
  lineTotal: number;
  cogs: number;
}

export function computeLine(line: LineInput, interState: boolean): ComputedLine {
  const gross = round2(line.qty * line.rate);
  const discountAmount = round2((gross * (line.discountPct ?? 0)) / 100);
  const taxableValue = round2(gross - discountAmount);
  const gst = splitGst(taxableValue, line.gstRate, interState);
  const lineTotal = round2(taxableValue + gst.tax);
  const cogs = round2(line.qty * (line.unitCost ?? 0));

  return {
    gross,
    discountAmount,
    taxableValue,
    cgst: gst.cgst,
    sgst: gst.sgst,
    igst: gst.igst,
    tax: gst.tax,
    lineTotal,
    cogs,
  };
}

/** Gross profit and margin for a period. GST is excluded from revenue. */
export function grossProfit(netSales: number, cogs: number): { grossProfit: number; marginPct: number } {
  const profit = round2(netSales - cogs);
  const marginPct = netSales > 0 ? round2((profit / netSales) * 100) : 0;
  return { grossProfit: profit, marginPct };
}

/** Net profit after operating expenses (rent, salaries, freight outward, etc.). */
export function netProfit(
  netSales: number,
  cogs: number,
  operatingExpenses: number,
): { grossProfit: number; netProfit: number; marginPct: number } {
  const gross = grossProfit(netSales, cogs);
  const net = round2(gross.grossProfit - operatingExpenses);
  return {
    grossProfit: gross.grossProfit,
    netProfit: net,
    marginPct: netSales > 0 ? round2((net / netSales) * 100) : 0,
  };
}

/** Moving weighted-average cost after receiving `qtyIn` at `unitCost`. */
export function movingAverageCost(
  currentQty: number,
  currentAvgCost: number,
  qtyIn: number,
  unitCost: number,
): number {
  const baseQty = Math.max(currentQty, 0);
  const denominator = baseQty + qtyIn;
  if (denominator <= 0) return round4(unitCost);
  return round4((baseQty * currentAvgCost + qtyIn * unitCost) / denominator);
}
