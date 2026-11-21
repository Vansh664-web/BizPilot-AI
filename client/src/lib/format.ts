/**
 * Indian rupee formatting. Every monetary value in the UI goes through these
 * helpers so the app is consistent: ₹1,25,000 — never $125,000.
 * All helpers are NaN-safe and round to paise before display.
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrPreciseFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Never let a bad input leak `NaN`, `Infinity` or `-₹0` into the UI. */
export function safeNumber(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** ₹0.01 precision, with the epsilon guard for values like 1.005. */
export function round2(value: number | string | null | undefined): number {
  const n = safeNumber(value);
  const rounded = Math.round((n + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** ₹1,25,000 */
export function inr(value: number | string | null | undefined): string {
  return inrFormatter.format(round2(value));
}

/** ₹1,25,000.50 */
export function inrPrecise(value: number | string | null | undefined): string {
  return inrPreciseFormatter.format(round2(value));
}

/** ₹1.25Cr / ₹12.5L / ₹1,250 — for KPI cards and chart axes. */
export function inrCompact(value: number | string | null | undefined): string {
  const amount = round2(value);
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);

  if (abs >= 1_00_00_000) return `${sign}₹${trim(abs / 1_00_00_000)}Cr`;
  if (abs >= 1_00_000) return `${sign}₹${trim(abs / 1_00_000)}L`;
  if (abs >= 1_000) return `${sign}₹${trim(abs / 1_000)}k`;
  return inr(amount);
}

/** 34.2% */
export function pct(value: number | string | null | undefined, digits = 1): string {
  return `${round2(value).toFixed(digits)}%`;
}

/** 1,250 (no currency, Indian grouping) */
export function qty(value: number | string | null | undefined, digits = 0): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(round2(value));
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** Indian financial year label for a date: 2026-27 (April–March). */
export function fiscalYear(date = new Date(), startMonth = 4): string {
  const year = date.getMonth() + 1 >= startMonth ? date.getFullYear() : date.getFullYear() - 1;
  const end = String((year + 1) % 100).padStart(2, '0');
  return `${year}-${end}`;
}

function trim(value: number): string {
  return Number(value.toFixed(2)).toString();
}
