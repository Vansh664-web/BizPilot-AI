import { describe, expect, it } from 'vitest';
import { generateUPIQR, generateWhatsAppMessage } from './upi';

describe('generateUPIQR', () => {
  it('builds a UPI intent URL with amount and reference', () => {
    const url = generateUPIQR({
      upiId: 'bizpilot@upi',
      merchantName: 'BizPilot AI',
      amount: 1250.5,
      currency: 'INR',
      reference: 'INV-1',
    });
    expect(url).toBe(
      'upi://pay?pa=bizpilot%40upi&pn=BizPilot+AI&cu=INR&am=1250.50&ref=INV-1',
    );
  });

  it('omits amount and reference when they are not given', () => {
    const url = generateUPIQR({
      upiId: 'shop@upi',
      merchantName: 'Shop',
      currency: 'INR',
    });
    expect(url).toBe('upi://pay?pa=shop%40upi&pn=Shop&cu=INR');
  });

  it('omits a zero amount', () => {
    const url = generateUPIQR({
      upiId: 'shop@upi',
      merchantName: 'Shop',
      amount: 0,
      currency: 'INR',
    });
    expect(url).not.toContain('am=');
  });
});

describe('generateWhatsAppMessage', () => {
  it('encodes a readable payment reminder', () => {
    const encoded = generateWhatsAppMessage({
      customerName: 'Rajesh',
      amount: 1250.5,
      upiId: 'bizpilot@upi',
      reference: 'INV-1',
    });
    expect(decodeURIComponent(encoded)).toBe(
      'Namaste Rajesh, payment of ₹1250.50 against UPI bizpilot@upi (INV-1). Kindly arrange payment. Thank you — BizPilot AI',
    );
    expect(encoded).not.toContain(' ');
  });
});
