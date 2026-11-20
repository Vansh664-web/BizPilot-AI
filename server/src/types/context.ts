import type { MemberRole } from './index';

export type { MemberRole };

export interface AuthInfo {
  userId: string;
  email: string | null;
}

export interface RequestContext extends AuthInfo {
  businessId: string;
  role: MemberRole;
}

/** Roles allowed to create/modify business documents. */
export const WRITE_ROLES: MemberRole[] = ['owner', 'admin', 'accountant'];

/** Sales staff may create invoices but not touch masters or purchases. */
export const SALES_ROLES: MemberRole[] = ['owner', 'admin', 'accountant', 'staff'];

export const ALL_ROLES: MemberRole[] = ['owner', 'admin', 'accountant', 'staff'];
