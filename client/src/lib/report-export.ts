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

export interface ReportPayload {
  type: ReportType;
  meta: ReportMeta;
  columns: ReportColumn[];
  rows: Array<Record<string, unknown>>;
  kpis: ReportKpi[];
  summary: Record<string, unknown>;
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
const PERCENT_FORMAT = '0.0"%"';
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
  if (kpi.kind === 'percent') return `${Number(kpi.value ?? 0).toFixed(1)}%`;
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
