import { describe, expect, it } from 'vitest';
import {
  fiscalYear,
  formatDate,
  inr,
  inrCompact,
  inrPrecise,
  pct,
  qty,
  round2,
  safeNumber,
} from './format';

describe('safeNumber', () => {
  it('never leaks NaN or Infinity', () => {
    expect(safeNumber('abc')).toBe(0);
    expect(safeNumber(null)).toBe(0);
    expect(safeNumber(undefined)).toBe(0);
    expect(safeNumber(Infinity)).toBe(0);
    expect(safeNumber('12.5')).toBe(12.5);
    expect(safeNumber(7)).toBe(7);
  });
});

describe('round2', () => {
  it('rounds to paise and normalises negative zero', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.675)).toBe(2.68);
    expect(round2(-0.001)).toBe(0);
    expect(Object.is(round2(-0.001), -0)).toBe(false);
  });
});

describe('rupee formatting', () => {
  it('uses Indian digit grouping', () => {
    expect(inr(125000)).toBe('₹1,25,000');
    expect(inr(0)).toBe('₹0');
    expect(inr('abc')).toBe('₹0');
  });

  it('keeps paise when asked', () => {
    expect(inrPrecise(125000.5)).toBe('₹1,25,000.50');
  });

  it('compacts to k / L / Cr', () => {
    expect(inrCompact(999)).toBe('₹999');
    expect(inrCompact(1250)).toBe('₹1.25k');
    expect(inrCompact(1250000)).toBe('₹12.5L');
    expect(inrCompact(125000000)).toBe('₹12.5Cr');
    expect(inrCompact(-1250000)).toBe('-₹12.5L');
    expect(inrCompact(100000)).toBe('₹1L');
  });
});

describe('pct and qty', () => {
  it('formats percentages with a fixed precision', () => {
    expect(pct(34.2)).toBe('34.2%');
    expect(pct('12.5', 0)).toBe('13%');
    expect(pct(0)).toBe('0.0%');
  });

  it('groups quantities without a currency', () => {
    expect(qty(1250)).toBe('1,250');
    expect(qty(1234.567, 2)).toBe('1,234.57');
  });
});

describe('formatDate', () => {
  it('renders a readable Indian date', () => {
    expect(formatDate('2026-12-11T12:00:00')).toBe('11 Dec 2026');
  });

  it('returns an em dash for missing or invalid input', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
    expect(formatDate('not-a-date')).toBe('—');
  });
});

describe('fiscalYear', () => {
  it('labels the April–March financial year', () => {
    expect(fiscalYear(new Date(2026, 3, 1))).toBe('2026-27');
    expect(fiscalYear(new Date(2026, 2, 31))).toBe('2025-26');
    expect(fiscalYear(new Date(2026, 11, 11))).toBe('2026-27');
  });
});
