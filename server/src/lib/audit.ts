export interface AuditMeta {
  businessId?: string;
  userId?: string;
  ip?: string;
  userAgent?: string;
  details?: Record<string, unknown>;
}

/** Inline audit logger - inserts directly via Supabase admin client */
export async function logAudit(
  supabaseAdmin: any,
  businessId: string,
  userId: string,
  action: string,
  entity:
    | 'contact'
    | 'invoice'
    | 'payment'
    | 'product'
    | 'expense'
    | 'supplier'
    | 'customer'
    | 'settings'
    | 'user'
    | 'custom',
  entityId: string,
  meta: AuditMeta = {}
) {
  try {
    await supabaseAdmin.from('audit_log').insert({
      business_id: businessId,
      user_id: userId,
      action,
      entity,
      entity_id: entityId,
      meta: meta.details || {},
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    // Silent fail - audit logging should not break primary flow
    console.error('Audit log failed:', err);
  }
}

/** Pre-built auditors for common operations */
export const audit = {
  contact: (supabaseAdmin: any, businessId: string, userId: string, action: string, contactId: string, details?: Record<string, unknown>) =>
    logAudit(supabaseAdmin, businessId, userId, action, 'contact', contactId, details),

  invoice: (supabaseAdmin: any, businessId: string, userId: string, action: string, invoiceId: string, details?: Record<string, unknown>) =>
    logAudit(supabaseAdmin, businessId, userId, action, 'invoice', invoiceId, details),

  payment: (supabaseAdmin: any, businessId: string, userId: string, action: string, paymentId: string, details?: Record<string, unknown>) =>
    logAudit(supabaseAdmin, businessId, userId, action, 'payment', paymentId, details),

  product: (supabaseAdmin: any, businessId: string, userId: string, action: string, productId: string, details?: Record<string, unknown>) =>
    logAudit(supabaseAdmin, businessId, userId, action, 'product', productId, details),

  expense: (supabaseAdmin: any, businessId: string, userId: string, action: string, expenseId: string, details?: Record<string, unknown>) =>
    logAudit(supabaseAdmin, businessId, userId, action, 'expense', expenseId, details),

  custom: (supabaseAdmin: any, businessId: string, userId: string, action: string, entity: string, entityId: string, details?: Record<string, unknown>) =>
    logAudit(supabaseAdmin, businessId, userId, action, entity as 'settings' | 'user' | 'custom', entityId, details),
};
