/**
 * Shared email hygiene for auth and contact forms.
 *
 * Goals:
 *  - Normalize before anything is stored or sent (trim + lowercase).
 *  - Reject addresses that will always bounce (bad shape, bad domain labels).
 *  - Surface common domain typos before a confirmation email is wasted.
 */

export const MAX_EMAIL_LENGTH = 254;

const LOCAL_RE = /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/i;
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const TLD_RE = /^[a-z]{2,63}$/i;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Strict, RFC-shaped validation without rejecting normal business addresses. */
export function isValidEmail(value: string): boolean {
  const email = normalizeEmail(value);
  if (!email || email.length > MAX_EMAIL_LENGTH) return false;

  const at = email.lastIndexOf('@');
  if (at < 1 || at !== email.indexOf('@')) return false;

  const local = email.slice(0, at);
  const domain = email.slice(at + 1);

  if (local.length > 64 || domain.length > 253) return false;
  if (!LOCAL_RE.test(local)) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (!domain.includes('.')) return false;

  const labels = domain.split('.');
  if (labels.some((label) => !LABEL_RE.test(label))) return false;

  return TLD_RE.test(labels[labels.length - 1] ?? '');
}

/**
 * Common domain typos that silently bounce confirmation emails.
 * Returns a corrected address, or null when the domain looks fine.
 */
const DOMAIN_FIXES: Record<string, string> = {
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'yahoo.con': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllook.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'rediff.con': 'rediffmail.com',
  'rediffmail.con': 'rediffmail.com',
};

export function emailDomainSuggestion(value: string): string | null {
  const email = normalizeEmail(value);
  const at = email.lastIndexOf('@');
  if (at < 1) return null;

  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const fixed = DOMAIN_FIXES[domain];
  return fixed ? `${local}@${fixed}` : null;
}
