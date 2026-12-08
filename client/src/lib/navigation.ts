import {
  BarChart3,
  Bot,
  Boxes,
  FileText,
  LayoutDashboard,
  Mic,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
  phase?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Primary sidebar navigation - matches requested BizPilot IA. */
export const SIDEBAR_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/app/dashboard', icon: LayoutDashboard, description: 'Executive overview and KPIs.' },
  { label: 'Sales', href: '/app/sales', icon: ShoppingCart, description: 'Sales orders and performance.' },
  { label: 'Purchases', href: '/app/purchases', icon: ShoppingBag, description: 'Purchase bills and suppliers.' },
  { label: 'Inventory', href: '/app/inventory', icon: Package, description: 'Stock, valuations and reorder alerts.' },
  { label: 'Customers', href: '/app/clients', icon: Users, description: 'Customer health, ledgers and follow-ups.' },
  { label: 'Suppliers', href: '/app/suppliers', icon: Truck, description: 'Supplier records and payables.' },
  { label: 'Invoices', href: '/app/transactions', icon: Receipt, description: 'GST invoices and billing.' },
  { label: 'Reports', href: '/app/reports', icon: BarChart3, description: 'Board-ready statements and exports.' },
  { label: 'AI Insights', href: '/app/ai-assistant', icon: Sparkles, description: 'Grounded AI chat and what-if simulator.' },
  { label: 'Settings', href: '/app/settings', icon: Settings, description: 'Business profile, team and preferences.' },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: 'AI Operator', href: '/app/operator', icon: Bot, description: 'Daily briefing, approvals and close-of-day.' },
  { label: 'Voice', href: '/app/ai-assistant', icon: Mic, description: 'Talk to BizPilot in your own language.' },
  { label: 'Automations', href: '/app/automations', icon: Bot, description: 'Reminders, restock drafts and digests.' },
  { label: 'Smart OCR', href: '/app/ocr', icon: FileText, description: 'Scan a supplier bill into a purchase.' },
  { label: 'Documents', href: '/app/documents', icon: FileText, description: 'Upload documents and make them searchable.' },
  { label: 'Finance', href: '/app/finance', icon: Boxes, description: 'Expenses and profitability.' },
];

/** Backward-compatible exports used by existing components. */
export const PILL_NAV: NavItem[] = SIDEBAR_NAV.filter((i) => i.href !== '/app/settings');
export const MORE_NAV: NavItem[] = SECONDARY_NAV;
export const NAV_GROUPS: NavGroup[] = [
  { label: 'Main', items: SIDEBAR_NAV.filter((i) => i.href !== '/app/settings') },
  { label: 'More', items: SECONDARY_NAV },
];

export const SETTINGS_ITEM: NavItem = SIDEBAR_NAV.find((i) => i.href === '/app/settings')!;

const ALL_ITEMS: NavItem[] = [...SIDEBAR_NAV, ...SECONDARY_NAV];

export function findNavItem(pathname: string): NavItem | undefined {
  if (pathname === '/app/crm') return SIDEBAR_NAV.find((i) => i.href === '/app/clients');
  return ALL_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}

export function findNavGroup(pathname: string): string | undefined {
  const item = findNavItem(pathname);
  if (!item) return undefined;
  if (SIDEBAR_NAV.some((n) => n.href === item.href)) return 'Main';
  return 'More';
}
