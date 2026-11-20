/**
 * Indian rupee formatting. Every monetary value in the UI goes through these
 * helpers so the app is consistent: ₹1,25,000 — never $125,000.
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

/** ₹1,25,000 */
export function inr(value: number | null | undefined): string {
  return inrFormatter.format(Number(value ?? 0));
}

/** ₹1,25,000.50 */
export function inrPrecise(value: number | null | undefined): string {
  return inrPreciseFormatter.format(Number(value ?? 0));
}

/** ₹1.25Cr / ₹12.5L / ₹1,250 — for KPI cards and chart axes. */
export function inrCompact(value: number | null | undefined): string {
  const amount = Number(value ?? 0);
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);

  if (abs >= 1_00_00_000) return `${sign}₹${trim(abs / 1_00_00_000)}Cr`;
  if (abs >= 1_00_000) return `${sign}₹${trim(abs / 1_00_000)}L`;
  if (abs >= 1_000) return `${sign}₹${trim(abs / 1_000)}k`;
  return inr(amount);
}

/** 34.2% */
export function pct(value: number | null | undefined, digits = 1): string {
  return `${Number(value ?? 0).toFixed(digits)}%`;
}

/** 1,250 (no currency, Indian grouping) */
export function qty(value: number | null | undefined, digits = 0): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(Number(value ?? 0));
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
