/**
 * Business-date helpers. All user-facing dates are Indian business dates, so
 * never derive a document date from an ISO/UTC timestamp — at 00:30 IST that
 * would silently write yesterday's date.
 */

export function localISODate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Start/end of a calendar day expressed with the IST offset (+05:30). */
export function dayBoundsIST(date: string): { start: string; end: string } {
  return {
    start: `${date}T00:00:00+05:30`,
    end: `${date}T23:59:59.999+05:30`,
  };
}

/** Indian financial year start (April 1) for a date, as `YYYY-MM-DD`. */
export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return localISODate(value);
}

export function fiscalYearStart(date = new Date()): string {
  const year = date.getMonth() + 1 >= 4 ? date.getFullYear() : date.getFullYear() - 1;
  return `${year}-04-01`;
}
