export interface UPIQRConfig {
  upiId: string; // e.g., 'bizpilot@upi'
  merchantName: string;
  amount?: number; // optional amount
  currency: string; // e.g., 'INR'
  reference?: string; // optional reference note
}

/** Generate UPI payment QR code data URL */
export function generateUPIQR(config: UPIQRConfig): string {
  const { upiId, merchantName, amount, currency = 'INR', reference } = config;

  // UPI URL format: upi://pay?pa=<pa>&pn=<pn>&mc=<mc>&am=<am>&cu=<cu>&<other>
  const upiUrl = new URL('upi://pay');
  upiUrl.searchParams.set('pa', upiId);
  upiUrl.searchParams.set('pn', merchantName);
  upiUrl.searchParams.set('cu', currency);

  if (amount) {
    upiUrl.searchParams.set('am', amount.toFixed(2));
  }
  if (reference) {
    upiUrl.searchParams.set('ref', reference);
  }

  // Return as data URL (can be used as img src directly)
  return upiUrl.toString();
}

/** Generate WhatsApp share message for payment reminder */
export function generateWhatsAppMessage({
  customerName,
  amount,
  upiId,
  reference,
}: {
  customerName: string;
  amount: number;
  upiId: string;
  reference?: string;
}): string {
  const text = `Namaste ${customerName}, payment of ₹${amount.toFixed(
    2,
  )} against UPI ${upiId}${reference ? ` (${reference})` : ''}. Kindly arrange payment. Thank you — BizPilot AI`;
  return encodeURIComponent(text);
}

export const upi = {
  qr: generateUPIQR,
  message: generateWhatsAppMessage,
};
