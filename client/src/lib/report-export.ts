import { formatDate, inr, inrPrecise, pct, qty } from './format';

export type ReportType = 'profit-loss' | 'sales-register' | 'inventory-valuation' | 'aging';
export type ReportKind = 'text' | 'number' | 'money' | 'percent' | 'date';

export interface ReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  kind?: ReportKind;
}

export interface ReportMeta {
  title: string;
  businessName: string;
  gstin: string | null;
  currency: string;
  startDate: string;
  endDate: string;
  category: string;
}

export interface ReportKpi {
  label: string;
  value: number;
  kind: 'money' | 'number' | 'percent';
}

export interface ReportComparison {
  mode?: 'previous' | 'last_year';
  startDate: string;
  endDate: string;
  kpis: ReportKpi[];
  summary: Record<string, unknown>;
}

export interface ReportPayload {
  type: ReportType;
  meta: ReportMeta;
  columns: ReportColumn[];
  rows: Array<Record<string, unknown>>;
  kpis: ReportKpi[];
  summary: Record<string, unknown>;
  trend?: Array<Record<string, unknown>>;
  comparison?: ReportComparison | null;
}

/** Columns whose sum is meaningless (mixed units, averages, per-unit costs). */
const NON_TOTAL_KEYS = new Set(['unit_cost', 'current_stock', 'qty_in', 'qty_out']);

export function computeReportTotals(report: ReportPayload): Record<string, number> | null {
  if (report.type === 'profit-loss') return null;
  const columns = report.columns.filter(
    (c) => (c.kind === 'money' || c.kind === 'number') && !NON_TOTAL_KEYS.has(c.key),
  );
  if (columns.length === 0) return null;
  return Object.fromEntries(
    columns.map((c) => [
      c.key,
      round2(report.rows.reduce((sum, row) => sum + Number(row[c.key] ?? 0), 0)),
    ]),
  );
}

export function formatReportCell(value: unknown, column: ReportColumn): string {
  if (value === null || value === undefined || value === '') return '—';
  switch (column.kind) {
    case 'money': {
      const amount = Number(value);
      return Number.isInteger(amount) ? inr(amount) : inrPrecise(amount);
    }
    case 'number': {
      const amount = Number(value);
      return Number.isInteger(amount) ? qty(amount) : qty(amount, 2);
    }
    case 'percent':
      return pct(Number(value));
    case 'date':
      return formatDate(String(value));
    default:
      return displayText(String(value), column);
  }
}

export function reportFileName(report: ReportPayload, extension: string): string {
  const slug = report.meta.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `bizpilot-${slug}-${report.meta.startDate}-to-${report.meta.endDate}.${extension}`;
}

// ---------------------------------------------------------------------------
// Excel — SheetJS workbook with branded header, KPI block and a totals row.
// ---------------------------------------------------------------------------

const INDIAN_MONEY = '[>=10000000]##\\,##\\,##\\,##0.00;[>=100000]##\\,##\\,##0.00;##,##0.00';
const INDIAN_INTEGER = '[>=10000000]##\\,##\\,##\\,##0;[>=100000]##\\,##\\,##0;##,##0';
const INDIAN_NUMBER = '[>=10000000]##\\,##\\,##\\,##0.##;[>=100000]##\\,##\\,##0.##;##,##0.##';
const PERCENT_FORMAT = '0.00"%"';
const DATE_FORMAT = 'dd-mmm-yyyy';

function numberFormat(value: unknown): string {
  return Number.isInteger(Number(value)) ? INDIAN_INTEGER : INDIAN_NUMBER;
}

interface NumericCell {
  row: number;
  col: number;
  format: string;
}

export async function exportReportExcel(report: ReportPayload): Promise<void> {
  const XLSX = await import('xlsx');
  const { meta, columns, rows, kpis } = report;
  const totals = computeReportTotals(report);
  const span = Math.max(columns.length, 5);
  const aoa: Array<Array<string | number | null>> = [];
  const merges: Array<{ s: { r: number; c: number }; e: { r: number; c: number } }> = [];
  const numeric: NumericCell[] = [];

  const push = (row: Array<string | number | null>): number => {
    aoa.push(row);
    return aoa.length - 1;
  };
  const merged = (values: Array<string | number | null>) => {
    const padded = [...values, ...Array<string>(Math.max(span - values.length, 0)).fill('')];
    const index = push(padded);
    merges.push({ s: { r: index, c: 0 }, e: { r: index, c: span - 1 } });
    return index;
  };

  merged([meta.businessName]);
  merged([meta.title]);
  merged([`Period: ${formatDate(meta.startDate)} to ${formatDate(meta.endDate)}`]);
  merged([
    `Category: ${meta.category === 'All' ? 'All' : titleCase(meta.category)}   |   GSTIN: ${meta.gstin ?? '—'}   |   Generated: ${new Date().toLocaleString('en-IN')}`,
  ]);
  push([]);

  merged(['SUMMARY']);
  if (kpis.length > 0) {
    push(kpis.map((k) => k.label));
    const valueRow = push(kpis.map((k) => k.value));
    kpis.forEach((k, col) => {
      numeric.push({
        row: valueRow,
        col,
        format:
          k.kind === 'money' ? INDIAN_MONEY : k.kind === 'percent' ? PERCENT_FORMAT : numberFormat(k.value),
      });
    });
  }
  push([]);

  merged(['REPORT DATA']);
  const headerRow = push(columns.map((c) => c.label));
  for (const row of rows) {
    const values = columns.map((c) => excelValue(row[c.key], c));
    const rowIndex = push(values);
    columns.forEach((c, col) => {
      if (c.kind === 'money') numeric.push({ row: rowIndex, col, format: INDIAN_MONEY });
      else if (c.kind === 'number') numeric.push({ row: rowIndex, col, format: numberFormat(row[c.key]) });
      else if (c.kind === 'percent') numeric.push({ row: rowIndex, col, format: PERCENT_FORMAT });
      else if (c.kind === 'date') numeric.push({ row: rowIndex, col, format: DATE_FORMAT });
    });
  }
  const dataEnd = aoa.length - 1;

  if (totals) {
    const totalRow = columns.map((c, index) => {
      if (index === 0) return 'TOTAL';
      const value = totals[c.key];
      return value === undefined ? '' : value;
    });
    const rowIndex = push(totalRow);
    columns.forEach((c, col) => {
      if (totals[c.key] === undefined) return;
      numeric.push({
        row: rowIndex,
        col,
        format: c.kind === 'money' ? INDIAN_MONEY : numberFormat(totals[c.key]),
      });
    });
  }

  push([]);
  merged(['Generated by BizPilot AI — confidential business report.']);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = merges;
  ws['!cols'] = columns.map((column, index) => ({
    wch: Math.min(
      36,
      Math.max(
        index === 0 ? 22 : 12,
        column.label.length + 3,
        ...rows.slice(0, 120).map((row) => String(row[column.key] ?? '').length + 2),
      ),
    ),
  }));

  for (const cell of numeric) {
    const address = XLSX.utils.encode_cell({ r: cell.row, c: cell.col });
    const target = ws[address];
    if (target && typeof target.v === 'number') target.z = cell.format;
  }

  if (rows.length > 0) {
    ws['!autofilter'] = {
      ref: XLSX.utils.encode_range({
        s: { r: headerRow, c: 0 },
        e: { r: dataEnd, c: columns.length - 1 },
      }),
    };
  }

  const workbook = XLSX.utils.book_new();
  workbook.Props = {
    Title: meta.title,
    Subject: `${meta.businessName} · ${formatDate(meta.startDate)} to ${formatDate(meta.endDate)}`,
    Author: meta.businessName,
    Company: meta.businessName,
    Application: 'BizPilot AI',
    CreatedDate: new Date(),
  };
  XLSX.utils.book_append_sheet(workbook, ws, safeSheetName(meta.title));
  if (report.trend && report.trend.length > 0) {
    const trendCols = Object.keys(report.trend[0] ?? { period: '' });
    const trendAoa = [trendCols, ...report.trend.map((r) => trendCols.map((c) => {
      const v = r[c];
      return typeof v === 'number' ? round2(v) : String(v ?? '');
    }))];
    const trendWs = XLSX.utils.aoa_to_sheet(trendAoa);
    XLSX.utils.book_append_sheet(workbook, trendWs, 'Trend Data');
  }
  if (report.comparison) {
    const cmpRows = [['Metric', 'Current', 'Previous', 'Delta', 'Delta %']];
    for (const k of report.kpis) {
      const prev = report.comparison.kpis.find((p) => p.label === k.label);
      const delta = prev ? round2(k.value - prev.value) : '';
      const deltaPct = prev && Math.abs(prev.value) > 0 ? round2(((k.value - prev.value) / Math.abs(prev.value)) * 100) : '';
      cmpRows.push([k.label, round2(k.value), prev ? round2(prev.value) : '', delta as any, deltaPct as any]);
    }
    const cmpWs = XLSX.utils.aoa_to_sheet(cmpRows);
    XLSX.utils.book_append_sheet(workbook, cmpWs, 'Comparison');
  }
  XLSX.writeFile(workbook, reportFileName(report, 'xlsx'), { compression: true });
}

function excelValue(value: unknown, column: ReportColumn): string | number {
  if (value === null || value === undefined || value === '') return '';
  if (column.kind === 'money' || column.kind === 'number' || column.kind === 'percent') {
    const number = Number(value);
    return Number.isFinite(number) ? number : String(value);
  }
  if (column.kind === 'date') return excelDate(value);
  return displayText(String(value), column);
}

function excelDate(value: unknown): string | number {
  const iso = String(value);
  const timestamp = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(timestamp)) return iso;
  return Math.round(timestamp / 86_400_000) + 25_569;
}

function safeSheetName(title: string): string {
  return title.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31) || 'Report';
}

// ---------------------------------------------------------------------------
// PDF — branded jsPDF document with KPI boxes, a paginated table and footers.
// ---------------------------------------------------------------------------

const NAVY: [number, number, number] = [15, 23, 42];
const EMERALD: [number, number, number] = [5, 150, 105];
const SLATE: [number, number, number] = [100, 116, 139];
const BORDER: [number, number, number] = [226, 232, 240];

type PdfDoc = import('jspdf').jsPDF;
type RGB = [number, number, number];

function pdfChartTitle(doc: PdfDoc, text: string, x: number, y: number) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text(text, x, y);
}

function drawPdfLegend(doc: PdfDoc, items: Array<{ label: string; color: RGB }>, x: number, y: number) {
  let cx = x;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  items.forEach((item) => {
    doc.setFillColor(...item.color);
    doc.rect(cx, y - 2.2, 2.8, 2.8, 'F');
    doc.setTextColor(71, 85, 105);
    doc.text(item.label, cx + 4, y);
    cx += doc.getTextWidth(item.label) + 10;
  });
}

function drawPdfBarChart(
  doc: PdfDoc,
  opts: { x: number; y: number; w: number; h: number; data: Array<{ label: string; value: number; color?: RGB }>; valueFmt?: (v: number) => string },
) {
  const { x, y, w, h, data } = opts;
  const fmt = opts.valueFmt ?? ((v: number) => pdfNumber(v, 'money'));
  const max = Math.max(1, ...data.map((d) => Math.abs(d.value)));
  const plotH = h - 14;
  const baseY = y + plotH;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.2);
  doc.line(x, baseY, x + w, baseY);
  const slot = w / Math.max(data.length, 1);
  const barW = Math.min(18, slot * 0.55);
  data.forEach((d, i) => {
    const bh = (Math.abs(d.value) / max) * (plotH - 6);
    const bx = x + i * slot + (slot - barW) / 2;
    const by = baseY - bh;
    doc.setFillColor(...(d.color ?? EMERALD));
    doc.roundedRect(bx, by, barW, Math.max(0.5, bh), 1, 1, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(71, 85, 105);
    const lbl = d.label.length > 10 ? `${d.label.slice(0, 10)}.` : d.label;
    doc.text(lbl, x + i * slot + slot / 2, baseY + 4.2, { align: 'center' });
    doc.setFontSize(5.5);
    doc.setTextColor(100, 116, 139);
    doc.text(fmt(d.value), x + i * slot + slot / 2, Math.max(y + 3, by - 1.5), { align: 'center' });
  });
}

function drawPdfLineChart(
  doc: PdfDoc,
  opts: { x: number; y: number; w: number; h: number; labels: string[]; series: Array<{ name: string; color: RGB; values: number[] }>; valueFmt?: (v: number) => string },
) {
  const { x, y, w, h, labels, series } = opts;
  const fmt = opts.valueFmt ?? ((v: number) => pdfNumber(v, 'money'));
  const all = series.flatMap((s) => s.values);
  const max = Math.max(1, ...all);
  const min = Math.min(0, ...all);
  const plotH = h - 14;
  const plotW = w - 2;
  const baseY = y + plotH;
  doc.setDrawColor(...BORDER);
  doc.line(x, baseY, x + w, baseY);
  const step = labels.length > 1 ? plotW / (labels.length - 1) : plotW;
  labels.forEach((l, i) => {
    const lx = x + (labels.length > 1 ? i * step : plotW / 2);
    doc.setFontSize(5.5);
    doc.setTextColor(100, 116, 139);
    const lbl = l.length > 8 ? `${l.slice(0, 8)}` : l;
    doc.text(lbl, lx, baseY + 4.2, { align: 'center' });
  });
  series.forEach((s) => {
    doc.setDrawColor(...s.color);
    doc.setLineWidth(0.7);
    s.values.forEach((v, i) => {
      if (i === 0) return;
      const x1 = x + (i - 1) * step;
      const x2 = x + i * step;
      const y1 = baseY - ((s.values[i - 1] - min) / (max - min || 1)) * (plotH - 4);
      const y2 = baseY - ((v - min) / (max - min || 1)) * (plotH - 4);
      doc.line(x1, y1, x2, y2);
    });
  });
  doc.setFontSize(5.5);
  doc.setTextColor(100, 116, 139);
  doc.text(fmt(max), x, y + 3);
}

function trendLabel(period: string): string {
  if (/^\d{4}-\d{2}$/.test(period)) {
    const [y, m] = period.split('-').map(Number);
    return new Date(y, (m ?? 1) - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(period)) return new Date(`${period}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  return period.replace(/_/g, ' ');
}

function buildPdfCharts(report: ReportPayload) {
  const trend = report.trend ?? [];
  if (report.type === 'profit-loss') {
    const s = report.summary as Record<string, number>;
    return {
      primary: { kind: 'bar' as const, title: 'Profit & Loss Overview', data: [
        { label: 'Revenue', value: Number(s.revenue ?? 0), color: [16,185,129] as RGB },
        { label: 'COGS', value: Number(s.cogs ?? 0), color: [245,158,11] as RGB },
        { label: 'Gross', value: Number(s.grossProfit ?? 0), color: [56,189,248] as RGB },
        { label: 'OpEx', value: Number(s.operatingExpenses ?? 0), color: [239,68,68] as RGB },
        { label: 'Net', value: Number(s.netProfit ?? 0), color: Number(s.netProfit ?? 0) >= 0 ? [16,185,129] as RGB : [239,68,68] as RGB },
      ]},
      trend: trend.length ? { kind: 'line' as const, title: 'P&L Trend', labels: trend.map((t) => trendLabel(String(t.period ?? ''))), series: [
        { name: 'Revenue', color: [16,185,129] as RGB, values: trend.map((t) => Number(t.revenue ?? 0)) },
        { name: 'Net Profit', color: [56,189,248] as RGB, values: trend.map((t) => Number(t.netProfit ?? 0)) },
      ]} : null,
    };
  }
  if (report.type === 'sales-register') {
    const statusMap = new Map<string, number>();
    report.rows.forEach((r) => { const k = String(r.status ?? 'unknown'); statusMap.set(k, (statusMap.get(k) ?? 0) + 1); });
    return {
      primary: { kind: 'bar' as const, title: 'Invoices by Status', data: [...statusMap.entries()].map(([k, v], i) => ({ label: k, value: v, color: ([[56,189,248],[16,185,129],[245,158,11],[239,68,68],[100,116,139]] as RGB[])[i % 5] })) },
      trend: trend.length ? { kind: 'line' as const, title: 'Sales Trend', labels: trend.map((t) => trendLabel(String(t.period ?? ''))), series: [
        { name: 'Sales', color: [16,185,129] as RGB, values: trend.map((t) => Number(t.sales ?? 0)) },
        { name: 'Collected', color: [56,189,248] as RGB, values: trend.map((t) => Number(t.collected ?? 0)) },
      ]} : null,
    };
  }
  if (report.type === 'inventory-valuation') {
    const top = [...report.rows].sort((a, b) => Number(b.stock_value ?? 0) - Number(a.stock_value ?? 0)).slice(0, 5);
    return {
      primary: { kind: 'bar' as const, title: 'Top Products by Stock Value', data: top.map((r, i) => ({ label: String(r.name ?? '').slice(0, 10), value: Number(r.stock_value ?? 0), color: ([[56,189,248],[16,185,129],[245,158,11],[139,92,246],[100,116,139]] as RGB[])[i % 5] })) },
      trend: trend.length ? { kind: 'line' as const, title: 'Stock Movement Trend', labels: trend.map((t) => trendLabel(String(t.period ?? ''))), series: [
        { name: 'Qty In', color: [16,185,129] as RGB, values: trend.map((t) => Number(t.qtyIn ?? 0)) },
        { name: 'Qty Out', color: [245,158,11] as RGB, values: trend.map((t) => Number(t.qtyOut ?? 0)) },
      ], valueFmt: (v: number) => pdfNumber(v, 'number') } : null,
    };
  }
  const agingData = (trend.length ? trend : []).map((t) => ({ label: trendLabel(String(t.period ?? '')), receivables: Number(t.receivables ?? 0), payables: Number(t.payables ?? 0) }));
  return {
    primary: { kind: 'bar' as const, title: 'Receivables vs Payables by Bucket', data: agingData.flatMap((d) => [
      { label: `${d.label} R`, value: d.receivables, color: [16,185,129] as RGB },
      { label: `${d.label} P`, value: d.payables, color: [245,158,11] as RGB },
    ]) },
    trend: null,
  };
}

export async function exportReportPdf(report: ReportPayload): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const { meta, columns, rows, kpis } = report;
  const totals = computeReportTotals(report);
  const landscape = columns.length > 6;
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  doc.setProperties({
    title: `${meta.businessName} — ${meta.title}`,
    subject: `${formatDate(meta.startDate)} to ${formatDate(meta.endDate)}`,
    author: meta.businessName,
    creator: 'BizPilot AI',
  });

  // Branded header band.
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(...EMERALD);
  doc.rect(0, 34, pageWidth, 1.2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.text(doc.splitTextToSize(meta.businessName, contentWidth - 55)[0] ?? meta.businessName, margin, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(226, 232, 240);
  doc.text(meta.title, margin, 21);
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Period: ${formatDate(meta.startDate)} to ${formatDate(meta.endDate)}   |   Category: ${meta.category === 'All' ? 'All' : titleCase(meta.category)}   |   Generated: ${formatDate(new Date().toISOString())}`,
    margin,
    27.5,
  );
  if (meta.gstin) {
    doc.text(`GSTIN: ${meta.gstin}`, pageWidth - margin, 27.5, { align: 'right' });
  }

  // KPI boxes.
  let y = 42;
  if (kpis.length > 0) {
    const perRow = Math.min(4, kpis.length);
    const gap = 3;
    const boxWidth = (contentWidth - gap * (perRow - 1)) / perRow;
    kpis.forEach((kpi, index) => {
      const col = index % perRow;
      const row = Math.floor(index / perRow);
      const x = margin + col * (boxWidth + gap);
      const boxY = y + row * 20;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.2);
      doc.roundedRect(x, boxY, boxWidth, 17, 1.6, 1.6, 'FD');
      doc.setFillColor(...EMERALD);
      doc.rect(x, boxY, 1.4, 17, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.7);
      doc.setTextColor(...SLATE);
      doc.text(kpi.label.toUpperCase(), x + 4, boxY + 5.4);
      const value = formatKpiPdf(kpi);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(value.length > 17 ? 9 : 11.2);
      doc.setTextColor(...NAVY);
      doc.text(value, x + 4, boxY + 12.8);
    });
    y += Math.ceil(kpis.length / perRow) * 20 + 4;
  }

  // Visual summary charts
  const charts = buildPdfCharts(report);
  const chartBlockH = 52;
  if (y + chartBlockH + 20 > pageHeight - 20) { doc.addPage(); y = 18; }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...NAVY);
  doc.text('Visual Summary', margin, y);
  y += 3;
  const chartGap = 6;
  const chartW = charts.trend ? (contentWidth - chartGap) / 2 : contentWidth;
  pdfChartTitle(doc, charts.primary.title, margin, y + 5);
  if (charts.primary.kind === 'bar') {
    drawPdfBarChart(doc, { x: margin, y: y + 7, w: chartW, h: chartBlockH - 8, data: charts.primary.data.slice(0, 8) });
  }
  if (charts.trend) {
    const tx = margin + chartW + chartGap;
    pdfChartTitle(doc, charts.trend.title, tx, y + 5);
    drawPdfLineChart(doc, { x: tx, y: y + 7, w: chartW, h: chartBlockH - 8, labels: charts.trend.labels, series: charts.trend.series, valueFmt: (charts.trend as any).valueFmt });
    drawPdfLegend(doc, charts.trend.series.map((s) => ({ label: s.name, color: s.color })), tx, y + chartBlockH + 1);
  }
  y += chartBlockH + 8;

  // Comparison summary
  if (report.comparison) {
    if (y + 16 > pageHeight - 20) { doc.addPage(); y = 18; }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    const cmpLabel = report.comparison.mode === 'last_year' ? 'same period last year' : 'previous period';
    doc.text(`Comparison vs ${cmpLabel} (${formatDate(report.comparison.startDate)} - ${formatDate(report.comparison.endDate)})`, margin, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    const cmpText = report.kpis.map((k) => {
      const prev = report.comparison?.kpis.find((p) => p.label === k.label);
      if (!prev) return `${k.label}: ${formatKpiPdf(k)}`;
      const delta = k.value - prev.value;
      const sign = delta > 0 ? '+' : '';
      const d = k.kind === 'money' ? `${sign}Rs ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(delta)}` : k.kind === 'percent' ? `${sign}${delta.toFixed(1)}%` : `${sign}${delta.toFixed(0)}`;
      return `${k.label}: ${formatKpiPdf(k)} (${d})`;
    }).join('   |   ');
    const cmpLines = doc.splitTextToSize(cmpText, contentWidth);
    doc.text(cmpLines, margin, y);
    y += cmpLines.length * 3.8 + 4;
  }

  const head = [columns.map((column) => column.label.replace(/₹/g, 'Rs.'))];
  const body = rows.map((row) => columns.map((column) => pdfCellValue(row[column.key], column)));
  const foot = totals
    ? [
        columns.map((column, index) => {
          if (index === 0) return 'TOTAL';
          const value = totals[column.key];
          return value === undefined ? '' : pdfNumber(value, column.kind);
        }),
      ]
    : undefined;

  const columnStyles: Record<number, { halign: 'left' | 'right' | 'center' }> = {};
  columns.forEach((column, index) => {
    columnStyles[index] = {
      halign:
        column.align ??
        (column.kind === 'money' || column.kind === 'number' || column.kind === 'percent'
          ? 'right'
          : 'left'),
    };
  });

  autoTable(doc, {
    startY: y,
    head,
    body,
    foot,
    theme: 'grid',
    margin: { left: margin, right: margin, top: 16, bottom: 18 },
    styles: {
      font: 'helvetica',
      fontSize: landscape ? 6.6 : 7.6,
      cellPadding: landscape ? 1.5 : 2,
      textColor: [30, 41, 59],
      lineColor: BORDER,
      lineWidth: 0.1,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: landscape ? 6.6 : 7.4,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    footStyles: { fillColor: [241, 245, 249], textColor: NAVY, fontStyle: 'bold' },
    columnStyles,
    didParseCell: (data) => {
      if (data.section === 'body') {
        const source = rows[data.row.index];
        if (source && source.bold === true) data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  // Footer and continuation headers on every page.
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    if (page > 1) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...SLATE);
      doc.text(`${meta.businessName}  ·  ${meta.title}`, margin, 8);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.2);
      doc.line(margin, 10, pageWidth - margin, 10);
    }
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(148, 163, 184);
    doc.text('Generated by BizPilot AI  ·  Confidential business report', margin, pageHeight - 7);
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
  }

  doc.save(reportFileName(report, 'pdf'));
}

function pdfCellValue(value: unknown, column: ReportColumn): string {
  if (value === null || value === undefined || value === '') return '—';
  switch (column.kind) {
    case 'money':
    case 'number':
    case 'percent':
      return pdfNumber(Number(value), column.kind);
    case 'date':
      return formatDate(String(value));
    default:
      return displayText(String(value), column);
  }
}

function displayText(value: string, column: ReportColumn): string {
  return column.key === 'status' || column.key === 'contact_type' || column.key === 'category'
    ? titleCase(value)
    : value;
}

function pdfNumber(value: number, kind?: ReportKind): string {
  if (kind === 'percent') return `${value.toFixed(1)}%`;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: kind === 'money' ? 2 : 0,
    maximumFractionDigits: kind === 'money' ? 2 : 2,
  }).format(value);
}

function formatKpiPdf(kpi: ReportKpi): string {
  if (kpi.kind === 'money') {
    return `Rs ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(kpi.value ?? 0)}`;
  }
  if (kpi.kind === 'percent') return `${Number(kpi.value ?? 0).toFixed(2)}%`;
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(kpi.value ?? 0);
}

function titleCase(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
