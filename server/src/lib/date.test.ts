import { describe, expect, it } from 'vitest';
import { addDays, dayBoundsIST, fiscalYearStart, localISODate } from './date';

describe('localISODate', () => {
  it('formats a local date as YYYY-MM-DD with padding', () => {
    expect(localISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(localISODate(new Date(2026, 11, 11))).toBe('2026-12-11');
  });
});

describe('dayBoundsIST', () => {
  it('bounds a business day with the +05:30 offset', () => {
    expect(dayBoundsIST('2026-12-11')).toEqual({
      start: '2026-12-11T00:00:00+05:30',
      end: '2026-12-11T23:59:59.999+05:30',
    });
  });
});

describe('addDays', () => {
  it('walks forward and backward across month and year edges', () => {
    expect(addDays('2026-12-11', 1)).toBe('2026-12-12');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-12-11', 0)).toBe('2026-12-11');
  });
});

describe('fiscalYearStart', () => {
  it('starts the Indian financial year on April 1', () => {
    expect(fiscalYearStart(new Date(2026, 3, 1))).toBe('2026-04-01');
    expect(fiscalYearStart(new Date(2026, 11, 11))).toBe('2026-04-01');
    expect(fiscalYearStart(new Date(2026, 2, 31))).toBe('2025-04-01');
  });
});
