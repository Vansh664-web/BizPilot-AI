import {
  BarChart3,
  LayoutDashboard,
  Package,
  ScanText,
  Settings,
  ShoppingCart,
  Sparkles,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
  phase: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      {
        label: 'Dashboard',
        href: '/app/dashboard',
        icon: LayoutDashboard,
        description: 'Cash, stock, margin and receivables at a glance.',
        phase: 'Phase 6',
      },
    ],
  },
  {
    label: 'Operations',
    items: [
      {
        label: 'Inventory',
        href: '/app/inventory',
        icon: Package,
        description: 'Products, stock levels, movements and valuations.',
        phase: 'Phase 3',
      },
      {
        label: 'Sales & Purchases',
        href: '/app/transactions',
        icon: ShoppingCart,
        description: 'GST invoices, purchase bills and supplier ledgers.',
        phase: 'Phase 4',
      },
      {
        label: 'Smart OCR',
        href: '/app/ocr',
        icon: ScanText,
        description: 'Scan a bill with Tesseract and turn it into a draft entry.',
        phase: 'Phase 7',
      },
    ],
  },
  {
    label: 'Money',
    items: [
      {
        label: 'Finance & Expenses',
        href: '/app/finance',
        icon: Wallet,
        description: 'Expenses, overheads and the monthly P&L.',
        phase: 'Phase 5',
      },
      {
        label: 'CRM & Payments',
        href: '/app/crm',
        icon: Users,
        description: 'Customers, suppliers, udhaar and collection reminders.',
        phase: 'Phase 5',
      },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      {
        label: 'BizPilot AI',
        href: '/app/ai-assistant',
        icon: Sparkles,
        description: 'Insights, forecasting and a chat that reads your numbers.',
        phase: 'Phase 7',
      },
      {
        label: 'Reports',
        href: '/app/reports',
        icon: BarChart3,
        description: 'Profitability, GST, ageing and exportable registers.',
        phase: 'Phase 9',
      },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = {
  label: 'Settings',
  href: '/app/settings',
  icon: Settings,
  description: 'Business profile, team roles, tax and AI preferences.',
  phase: 'Phase 2',
};

const ALL_ITEMS: NavItem[] = [...NAV_GROUPS.flatMap((group) => group.items), SETTINGS_ITEM];

export function findNavItem(pathname: string): NavItem | undefined {
  return ALL_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}

export function findNavGroup(pathname: string): string | undefined {
  return NAV_GROUPS.find((group) =>
    group.items.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)),
  )?.label;
}
