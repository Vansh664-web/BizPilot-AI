export const APP = {
  name: 'BizPilot AI',
  shortName: 'BizPilot',
  tagline: 'Your Business. Your Data. Your AI Growth Partner.',
  version: '1.0.0',
  phase: 'Phase 11 · Executive Intelligence',
} as const;

/**
 * TODO(phase-2): replace with the workspace loaded from Supabase
 * (businesses + business_members for the signed-in user).
 */
export const ACTIVE_BUSINESS = {
  name: 'My Business',
  meta: 'Set up workspace',
  initials: 'MB',
  plan: 'Trial',
} as const;

/** TODO(phase-2): replace with the Supabase session user. */
export const ACTIVE_USER = {
  name: 'Guest',
  email: 'Not signed in',
  initials: 'G',
} as const;
