import { describe, expect, it } from 'vitest';
import {
  computeLine,
  grossProfit,
  movingAverageCost,
  netProfit,
  round2,
  round4,
  roundRupee,
  splitGst,
} from './money';

describe('rounding', () => {
  it('rounds half-paise up despite float error', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.675)).toBe(2.68);
    expect(round2(-0.004)).toBe(0);
  });

  it('keeps 4dp for unit costs and whole rupees for documents', () => {
    expect(round4(1.23456)).toBe(1.2346);
    expect(roundRupee(318.6)).toBe(319);
    expect(roundRupee(318.4)).toBe(318);
  });
});

describe('splitGst', () => {
  it('splits intra-state GST into equal CGST + SGST', () => {
    expect(splitGst(1000, 18, false)).toEqual({ cgst: 90, sgst: 90, igst: 0, tax: 180 });
  });

  it('puts the whole tax in IGST for inter-state supply', () => {
    expect(splitGst(1000, 18, true)).toEqual({ cgst: 0, sgst: 0, igst: 180, tax: 180 });
  });

  it('always keeps cgst + sgst exactly equal to tax', () => {
    for (const taxable of [0.05, 333, 999.99, 12345.67]) {
      for (const rate of [5, 12, 18, 28]) {
        const gst = splitGst(taxable, rate, false);
        expect(round2(gst.cgst + gst.sgst)).toBe(gst.tax);
        expect(round2(gst.cgst + gst.sgst + gst.igst)).toBe(gst.tax);
      }
    }
  });
});

describe('computeLine', () => {
  it('applies discount before GST and computes COGS from unit cost', () => {
    const line = computeLine({ qty: 3, rate: 100, discountPct: 10, gstRate: 18, unitCost: 60 }, false);
    expect(line).toEqual({
      gross: 300,
      discountAmount: 30,
      taxableValue: 270,
      cgst: 24.3,
      sgst: 24.3,
      igst: 0,
      tax: 48.6,
      lineTotal: 318.6,
      cogs: 180,
    });
  });

  it('uses IGST for inter-state lines', () => {
    const line = computeLine({ qty: 1, rate: 500, gstRate: 12 }, true);
    expect(line.igst).toBe(60);
    expect(line.cgst).toBe(0);
    expect(line.sgst).toBe(0);
    expect(line.cogs).toBe(0);
    expect(line.lineTotal).toBe(560);
  });
});

describe('profit helpers', () => {
  it('computes gross profit and margin', () => {
    expect(grossProfit(1000, 600)).toEqual({ grossProfit: 400, marginPct: 40 });
  });

  it('returns zero margin when sales are zero', () => {
    expect(grossProfit(0, 100)).toEqual({ grossProfit: -100, marginPct: 0 });
  });

  it('subtracts operating expenses for net profit', () => {
    expect(netProfit(1000, 600, 150)).toEqual({ grossProfit: 400, netProfit: 250, marginPct: 25 });
  });
});

describe('movingAverageCost', () => {
  it('blends old and incoming stock by quantity', () => {
    expect(movingAverageCost(10, 50, 10, 70)).toBe(60);
  });

  it('falls back to the incoming cost when there is no stock', () => {
    expect(movingAverageCost(0, 0, 5, 20)).toBe(20);
    expect(movingAverageCost(0, 0, 0, 42)).toBe(42);
  });

  it('treats negative stock as zero', () => {
    expect(movingAverageCost(-5, 50, 10, 70)).toBe(70);
  });
});
