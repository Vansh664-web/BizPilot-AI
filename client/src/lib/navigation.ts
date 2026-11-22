import {
  BarChart3,
  Bot,
  FileText,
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

/** The six primary destinations in the floating top pill. */
export const PILL_NAV: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/app/dashboard',
    icon: LayoutDashboard,
    description: 'Executive overview and AI briefing.',
    phase: 'Phase 6',
  },
  {
    label: 'Inventory',
    href: '/app/inventory',
    icon: Package,
    description: 'Stock, valuations and reorder alerts.',
    phase: 'Phase 3',
  },
  {
    label: 'Clients & CRM',
    href: '/app/clients',
    icon: Users,
    description: 'Client health, ledgers and follow-ups.',
    phase: 'Phase 11',
  },
  {
    label: 'Sales & Invoices',
    href: '/app/transactions',
    icon: ShoppingCart,
    description: 'GST invoices and purchase bills.',
    phase: 'Phase 4',
  },
  {
    label: 'Expenses',
    href: '/app/finance',
    icon: Wallet,
    description: 'Expense capture and profitability.',
    phase: 'Phase 5',
  },
  {
    label: 'AI Automations',
    href: '/app/automations',
    icon: Bot,
    description: 'Reminders, restock drafts and CEO digest.',
    phase: 'Phase 11',
  },
];

export const MORE_NAV: NavItem[] = [
  {
    label: 'AI Operator',
    href: '/app/operator',
    icon: Bot,
    description: 'Daily briefing, approvals, prepared documents and close-of-day report.',
    phase: 'Phase 12',
  },
  {
    label: 'Reports & Exports',
    href: '/app/reports',
    icon: BarChart3,
    description: 'Board-ready statements and exports.',
    phase: 'Phase 9',
  },
  {
    label: 'AI Assistant',
    href: '/app/ai-assistant',
    icon: Sparkles,
    description: 'Grounded chat and what-if simulator.',
    phase: 'Phase 8',
  },
  {
    label: 'Smart OCR',
    href: '/app/ocr',
    icon: ScanText,
    description: 'Scan a supplier bill into a purchase.',
    phase: 'Phase 7',
  },
  {
    label: 'Documents',
    href: '/app/documents',
    icon: FileText,
    description: 'Upload documents and make them searchable by AI.',
    phase: 'Phase 11',
  },
];

export const NAV_GROUPS: NavGroup[] = [
  { label: 'Workspace', items: PILL_NAV },
  { label: 'Intelligence', items: MORE_NAV },
];

export const SETTINGS_ITEM: NavItem = {
  label: 'Settings',
  href: '/app/settings',
  icon: Settings,
  description: 'Business profile, team roles and preferences.',
  phase: 'Phase 10',
};

const ALL_ITEMS: NavItem[] = [...PILL_NAV, ...MORE_NAV, SETTINGS_ITEM];

export function findNavItem(pathname: string): NavItem | undefined {
  if (pathname === '/app/crm') return PILL_NAV[2];
  return ALL_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}

export function findNavGroup(pathname: string): string | undefined {
  const item = findNavItem(pathname);
  if (!item) return undefined;
  return PILL_NAV.some((n) => n.href === item.href) ? 'Workspace' : 'Intelligence';
}
