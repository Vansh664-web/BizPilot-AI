import {
  BarChart3,
  Package,
  ScanText,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface ModuleConfig {
  title: string;
  description: string;
  phase: string;
  icon: LucideIcon;
  features: string[];
}

export const MODULES: Record<string, ModuleConfig> = {
  inventory: {
    title: 'Inventory',
    description: 'Everything you stock, what it cost, and what needs reordering.',
    phase: 'Phase 3',
    icon: Package,
    features: [
      'Product catalogue with HSN, unit and GST rate',
      'Moving-average cost and stock valuation',
      'Stock movements ledger with adjustments',
      'Low-stock and dead-stock alerts',
      'Reorder suggestions from sales velocity',
      'Bulk import from Excel',
    ],
  },
  sales: {
    title: 'Sales',
    description: 'Track sales orders, invoices and customer revenue in one place.',
    phase: 'Phase 4',
    icon: ShoppingCart,
    features: [
      'Sales orders and GST invoices',
      'Live CGST/SGST/IGST split',
      'Invoice numbering per financial year',
      'Payments, partial payments and status badges',
      'Printable GST invoice PDFs',
      'Sales performance insights',
    ],
  },
  purchases: {
    title: 'Purchases',
    description: 'Supplier bills, purchase orders and inward stock flows.',
    phase: 'Phase 4',
    icon: ShoppingBag,
    features: [
      'Purchase bills with freight capitalised into cost',
      'Supplier-wise purchase history',
      'Stock updates on purchase posting',
      'Payment tracking and payables',
      'Purchase register and exports',
      'OCR bill capture integration',
    ],
  },
  suppliers: {
    title: 'Suppliers',
    description: 'Manage supplier profiles, payables and purchase relationships.',
    phase: 'Phase 5',
    icon: Truck,
    features: [
      'Supplier profiles with GSTIN and contacts',
      'Payables and ageing buckets',
      'Supplier ledger and purchase history',
      'Payment reminders and follow-ups',
      'Credit terms and risk flags',
      'Quick purchase bill creation',
    ],
  },
  finance: {
    title: 'Finance & Expenses',
    description: 'Overheads, transport and the true net profit after everything.',
    phase: 'Phase 5',
    icon: Wallet,
    features: [
      'Expense capture by category',
      'Recurring rent, salary and utility entries',
      'Freight outward vs freight inward treatment',
      'Monthly P&L: gross profit to net profit',
      'Receipt uploads via Supabase Storage',
      'Cash-flow view by payment mode',
    ],
  },
  crm: {
    title: 'CRM & Payments',
    description: 'Who owes you, who you owe, and how long it has been pending.',
    phase: 'Phase 5',
    icon: Users,
    features: [
      'Customer and supplier profiles with GSTIN',
      'Party ledger with running balance',
      'Receivables and payables ageing buckets',
      'Credit limits and overdue flags',
      'WhatsApp / copy-ready payment reminders',
      'Collection risk scoring',
    ],
  },
  ocr: {
    title: 'Smart OCR',
    description: 'Photograph a supplier bill and review a ready-to-save purchase draft.',
    phase: 'Phase 7',
    icon: ScanText,
    features: [
      'Tesseract.js text extraction on the server',
      'Gemini structured parsing of bill fields',
      'Line-item matching against your catalogue',
      'Confidence flags before anything is saved',
      'Manual correction before posting',
      'Original bill stored with the purchase',
    ],
  },
  ai: {
    title: 'BizPilot AI',
    description: 'Your numbers, explained — with concrete next actions.',
    phase: 'Phase 7',
    icon: Sparkles,
    features: [
      'Daily insight cards: margin, stock, receivables',
      'Ask questions about your own business data',
      'Demand forecast and reorder priorities',
      'Overdue collection reminder drafts',
      'Anomaly detection on bills and margins',
      'Server-only Gemini calls with quotas and caching',
    ],
  },
  reports: {
    title: 'Reports',
    description: 'The registers, statements and exports your accountant asks for.',
    phase: 'Phase 6',
    icon: BarChart3,
    features: [
      'Profit & loss for any date range',
      'Sales and purchase registers',
      'GST summary: output, input, net payable',
      'Product profitability and stock reports',
      'Party outstanding statements',
      'PDF and Excel (SheetJS) exports',
    ],
  },
  settings: {
    title: 'Settings',
    description: 'Business identity, tax defaults, team access and AI preferences.',
    phase: 'Phase 2',
    icon: Settings,
    features: [
      'Business profile, logo and address',
      'GSTIN, state and invoice prefix',
      'Team invitations with owner/admin/accountant/staff roles',
      'Invoice and rounding preferences',
      'AI quota and data-sharing controls',
      'Backup and data export',
    ],
  },
};
