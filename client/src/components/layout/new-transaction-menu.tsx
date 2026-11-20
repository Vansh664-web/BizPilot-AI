import { ChevronDown, IndianRupee, Package, Plus, ReceiptText, ShoppingCart, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { LucideIcon } from 'lucide-react';

interface TransactionAction {
  label: string;
  description: string;
  phase: string;
  icon: LucideIcon;
  shortcut: string;
}

const ACTIONS: TransactionAction[] = [
  {
    label: 'Sale invoice',
    description: 'Bill a customer with GST and stock deduction.',
    phase: 'Phase 4',
    icon: ReceiptText,
    shortcut: 'S',
  },
  {
    label: 'Purchase bill',
    description: 'Record a supplier bill and update landed cost.',
    phase: 'Phase 4',
    icon: ShoppingCart,
    shortcut: 'P',
  },
  {
    label: 'Add product',
    description: 'Create a stock item with HSN, unit and margins.',
    phase: 'Phase 3',
    icon: Package,
    shortcut: 'I',
  },
  {
    label: 'Record payment',
    description: 'Receipt from a customer or payment to a supplier.',
    phase: 'Phase 5',
    icon: IndianRupee,
    shortcut: 'R',
  },
  {
    label: 'Add expense',
    description: 'Rent, salary, freight or any overhead.',
    phase: 'Phase 5',
    icon: Wallet,
    shortcut: 'E',
  },
];

export function NewTransactionMenu() {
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
            onSelect={() =>
              toast.info(action.label, {
                description: `${action.description} Available in ${action.phase}.`,
              })
            }
          >
            <action.icon className="mt-0.5" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium">{action.label}</span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                {action.description}
              </span>
            </span>
            <DropdownMenuShortcut>{action.shortcut}</DropdownMenuShortcut>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-[10.5px] text-muted-foreground">
          Shortcuts activate once the modules ship.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
