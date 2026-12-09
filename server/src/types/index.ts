export type MemberRole = 'owner' | 'admin' | 'accountant' | 'staff' | 'sales_staff' | 'inventory_staff' | 'viewer';

export type DocumentStatus = 'draft' | 'sent' | 'partial' | 'paid' | 'overdue' | 'cancelled';

export type PaymentKind = 'receipt' | 'payment';

export type PaymentMode = 'cash' | 'upi' | 'bank' | 'cheque' | 'card' | 'credit';

export type PartyType = 'customer' | 'supplier' | 'both';

export type StockMovementType =
  | 'opening'
  | 'purchase'
  | 'sale'
  | 'purchase_return'
  | 'sale_return'
  | 'adjustment';

export type ExpenseCategory =
  | 'rent'
  | 'salary'
  | 'freight'
  | 'utilities'
  | 'packaging'
  | 'marketing'
  | 'transport'
  | 'misc';
