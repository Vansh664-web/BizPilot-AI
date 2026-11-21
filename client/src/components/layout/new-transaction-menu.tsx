import { useNavigate } from 'react-router-dom';
import { ChevronDown, IndianRupee, Package, Plus, ReceiptText, ShoppingCart, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { LucideIcon } from 'lucide-react';

interface QuickAction {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  shortcut: string;
}

const ACTIONS: QuickAction[] = [
  {
    label: 'Sale invoice',
    description: 'Bill a customer with GST and stock deduction.',
    href: '/app/transactions',
    icon: ReceiptText,
    shortcut: 'S',
  },
  {
    label: 'Purchase bill',
    description: 'Record a supplier bill and update stock.',
    href: '/app/transactions',
    icon: ShoppingCart,
    shortcut: 'P',
  },
  {
    label: 'Add product',
    description: 'Create a stock item with HSN, unit and margins.',
    href: '/app/inventory',
    icon: Package,
    shortcut: 'I',
  },
  {
    label: 'Record payment',
    description: 'Settle customer dues or pay a supplier.',
    href: '/app/crm',
    icon: IndianRupee,
    shortcut: 'R',
  },
  {
    label: 'Add expense',
    description: 'Rent, salary, freight or any overhead.',
    href: '/app/finance',
    icon: Wallet,
    shortcut: 'E',
  },
];

export function NewTransactionMenu() {
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" className="h-9 gap-1.5 rounded-lg px-2.5 sm:px-3">
          <Plus className="size-4" />
          <span className="hidden sm:inline">New Transaction</span>
          <span className="sr-only sm:hidden">New transaction</span>
          <ChevronDown className="hidden size-3.5 opacity-70 sm:block" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-[270px]">
        <DropdownMenuLabel>Create</DropdownMenuLabel>
        {ACTIONS.map((action) => (
          <DropdownMenuItem
            key={action.label}
            className="items-start gap-2.5 py-2"
            onSelect={() => navigate(action.href)}
          >
            <action.icon className="mt-0.5" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium">{action.label}</span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                {action.description}
              </span>
            </span>
            <span className="ml-2 text-[10px] text-muted-foreground">{action.shortcut}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-[10.5px] text-muted-foreground">
          Each action opens the right module.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
