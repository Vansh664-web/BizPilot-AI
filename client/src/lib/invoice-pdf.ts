import { round2 } from './format';

// ---------------------------------------------------------------------------
// Sales invoice PDF (GST) — generated entirely client-side; nothing uploaded.
// ---------------------------------------------------------------------------

export interface InvoicePdfLine {
  id?: string;
  product_id?: string;
  product_name: string;
  unit?: string;
  qty: number;
  rate: number;
  discount_pct?: number;
  taxable_value: number;
  line_total?: number;
  unit_cost?: number;
  /** GST rate % on this line. */
  gst_rate?: number;
  cgst_amount?: number;
  sgst_amount?: number;
  igst_amount?: number;
  /** Total GST on this line. */
  tax_amount?: number;
  discount_amount?: number;
}

export interface InvoicePdfData {
  type: 'sale' | 'purchase';
  id?: string;
  invoice_number: string;
  contact_id?: string;
  contact_name?: string | null;
  contact?: { id?: string; name?: string; phone?: string | null; email?: string | null; gstin?: string | null } | null;
  date?: string;
  due_date?: string | null;
  status?: string;
  total: number;
  amount_paid: number;
  balance: number;
  subtotal?: number;
  discount_total?: number;
  tax_total?: number;
  transport_cost?: number;
  notes?: string | null;
  items?: InvoicePdfLine[];
}

export interface InvoicePdfContext {
  businessName?: string | null;
  businessGstin?: string | null;
}

const MONEY_PREFIX = 'Rs. ';

function money(value: number): string {
  return `${MONEY_PREFIX}${round2(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function invoiceFileName(invoiceNumber: string): string {
  const safe = invoiceNumber.replace(/[/\\?%*:|"<>]/g, '-').replace(/\s+/g, '-');
  return `invoice-${safe || 'sales'}.pdf`;
}

function lineGstRate(line: InvoicePdfLine): number {
  return round2(line.gst_rate ?? 0);
}

function lineTaxable(line: InvoicePdfLine): number {
  return round2(line.taxable_value ?? round2(line.qty * line.rate) - round2((round2(line.qty * line.rate) * (line.discount_pct ?? 0)) / 100));
}

function lineTax(line: InvoicePdfLine): number {
  if (typeof line.tax_amount === 'number') return round2(line.tax_amount);
  const componentSum = round2((line.cgst_amount ?? 0) + (line.sgst_amount ?? 0) + (line.igst_amount ?? 0));
  if (componentSum > 0) return componentSum;
  return round2(lineTaxable(line) * (lineGstRate(line) / 100));
}

function lineTotal(line: InvoicePdfLine): number {
  return round2(line.line_total ?? lineTaxable(line) + lineTax(line));
}

/** Build + return the invoice PDF as a Blob (download or share it). */
export async function generateInvoicePdfBlob(data: InvoicePdfData, context: InvoicePdfContext = {}): Promise<{ blob: Blob; filename: string }> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const items = data.items ?? [];
  const subtotal = round2(data.subtotal ?? items.reduce((a, i) => a + round2(i.qty * i.rate), 0));
  const discountTotal = round2(data.discount_total ?? items.reduce((a, i) => a + (i.discount_amount ?? 0), 0));
  const taxableTotal = round2(items.length ? items.reduce((a, i) => a + lineTaxable(i), 0) : subtotal - discountTotal);
  const taxTotal = round2(data.tax_total ?? items.reduce((a, i) => a + lineTax(i), 0));
  const total = round2(data.total ?? taxableTotal + taxTotal + round2(data.transport_cost ?? 0));
  const amountPaid = round2(data.amount_paid ?? 0);
  const balance = round2(data.balance ?? total - amountPaid);

  // --- Header ---------------------------------------------------------------
  const businessName = context.businessName?.trim() || 'BizPilot AI';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(doc.splitTextToSize(businessName, contentWidth - 55)[0] ?? businessName, margin, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const businessGstin = context.businessGstin?.trim();
  doc.text(businessGstin ? `GSTIN: ${businessGstin}` : 'GST invoice', margin, 21);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('SALES INVOICE', pageWidth - margin, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Invoice No: ${data.invoice_number}`, pageWidth - margin, 20, { align: 'right' });
  if (data.date) doc.text(`Date: ${formatIsoDate(data.date)}`, pageWidth - margin, 25, { align: 'right' });
  if (data.due_date) doc.text(`Due: ${formatIsoDate(data.due_date)}`, pageWidth - margin, 30, { align: 'right' });
  if (data.status) doc.text(`Status: ${data.status}`, pageWidth - margin, data.due_date ? 35 : 30, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(margin, 40, pageWidth - margin, 40);

  // --- Bill-to --------------------------------------------------------------
  let y = 47;
  const customerName = data.contact?.name ?? data.contact_name ?? '—';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('BILL TO', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(doc.splitTextToSize(customerName, contentWidth / 2 - 4)[0] ?? customerName, margin, y + 5);
  doc.setTextColor(100, 116, 139);
  if (data.contact?.phone) doc.text(`Phone: ${data.contact.phone}`, margin, y + 10);
  if (data.contact?.email) doc.text(`Email: ${data.contact.email}`, margin, y + 15);
  if (data.contact?.gstin) doc.text(`Customer GSTIN: ${data.contact.gstin}`, margin, y + (data.contact?.phone ? (data.contact?.email ? 20 : 15) : data.contact?.email ? 15 : 10));
  y += 24;

  // --- Line items ------------------------------------------------------------
  autoTable(doc, {
    startY: y,
    head: [['Item', 'Qty', 'Rate', 'Taxable', 'GST %', 'GST Amt', 'Total']],
    body: items.map((line) => [
      `${line.product_name}${line.unit ? ` (${line.unit})` : ''}`,
      round2(line.qty).toString(),
      money(line.rate),
      money(lineTaxable(line)),
      `${lineGstRate(line).toFixed(2)}%`,
      money(lineTax(line)),
      money(lineTotal(line)),
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240], lineWidth: 0.1, overflow: 'linebreak' },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: { 0: { cellWidth: 52 }, 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } },
    margin: { left: margin, right: margin },
  });
  const afterTable = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20;
  y = afterTable + 6;

  // --- Totals ----------------------------------------------------------------
  const cgst = round2(taxTotal / 2);
  const sgst = round2(taxTotal - cgst);
  const totals: Array<[string, string, boolean?]> = [
    ['Subtotal', money(subtotal)],
    ['Discount', `-${money(discountTotal)}`],
    ['Taxable value', money(taxableTotal)],
    ['CGST', money(cgst)],
    ['SGST', money(sgst)],
    ['IGST', money(0)],
    ...(round2(data.transport_cost ?? 0) ? ([['Transport', money(round2(data.transport_cost ?? 0))]] as Array<[string, string, boolean?]>) : []),
    ['Total', money(total), true],
    ['Paid', money(amountPaid)],
    ['Balance due', money(balance), true],
  ];
  const labelX = pageWidth - margin - 60;
  const valueX = pageWidth - margin;
  for (const [label, value, bold] of totals) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...(bold ? ([15, 23, 42] as [number, number, number]) : ([100, 116, 139] as [number, number, number])));
    doc.text(label, labelX, y);
    doc.text(value, valueX, y, { align: 'right' });
    if (bold) {
      doc.setDrawColor(226, 232, 240);
      doc.line(labelX, y + 1.5, valueX, y + 1.5);
    }
    y += 5.5;
  }

  // --- Notes + footer ---------------------------------------------------------
  if (data.notes) {
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const noteLines = doc.splitTextToSize(`Notes: ${data.notes}`, contentWidth).slice(0, 4);
    doc.text(noteLines, margin, y);
  }
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Invoice ${data.invoice_number} · GST calculated on discounted taxable value`, margin, pageHeight - 8);

  const blob = doc.output('blob');
  return { blob, filename: invoiceFileName(data.invoice_number) };
}

/** Trigger a browser download of the invoice PDF. */
export async function downloadInvoicePdf(data: InvoicePdfData, context: InvoicePdfContext = {}): Promise<void> {
  const { blob, filename } = await generateInvoicePdfBlob(data, context);
  triggerBlobDownload(blob, filename);
}

/** Share the invoice PDF with the OS share sheet; fall back to download. Returns 'shared' | 'downloaded'. */
export async function shareInvoicePdf(data: InvoicePdfData, context: InvoicePdfContext = {}): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const { blob, filename } = await generateInvoicePdfBlob(data, context);
  const file = new File([blob], filename, { type: 'application/pdf' });
  const shareTitle = `Invoice ${data.invoice_number}`;
  const shareText = `Sales invoice ${data.invoice_number}${data.contact?.name ? ` for ${data.contact.name}` : ''} · Total ${money(data.total ?? 0)}`;

  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  const canShareFile = typeof nav.share === 'function' && (typeof nav.canShare !== 'function' || nav.canShare({ files: [file] }));
  if (canShareFile) {
    try {
      await nav.share({ title: shareTitle, text: shareText, files: [file] });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Fall through to download when the share sheet cannot accept files.
    }
  }
  triggerBlobDownload(blob, filename);
  return 'downloaded';
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function formatIsoDate(value: string): string {
  const d = new Date(value.includes('T') ? value : `${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
