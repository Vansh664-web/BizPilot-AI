# Email Deliverability & Sending Practices

**Project:** BizPilot AI  
**Auth provider:** Supabase Auth (hosted)  
**Last audited:** 2026-12-04

This project does **not** send marketing or invoice email itself. The only outbound email is Supabase Auth: signup confirmation, resend confirmation and password recovery. Guest/demo mode is entirely in-memory and never sends email.

---

## 1. Configure custom SMTP (required before production)

Supabase's built-in SMTP is a shared, best-effort service:

- It only delivers to addresses that belong to your Supabase organization's team members. Anyone else fails with **"Email address not authorized."**
- It is limited to roughly **2 messages per hour**.
- It has no delivery SLA.

Use a dedicated transactional provider:

1. Create an account with one of: **Resend, Postmark, Amazon SES, SendGrid, Brevo, ZeptoMail**.
2. Verify your sending domain with the provider (DNS records below).
3. In Supabase Dashboard → **Authentication → SMTP Settings** (`https://supabase.com/dashboard/project/iykagwtokopgeawgruuk/auth/smtp`):
   - Enable **Custom SMTP**
   - Host / port (usually `587` with STARTTLS, or `465` with TLS)
   - SMTP username + password/API key
   - **Sender email:** `no-reply@auth.yourdomain.com` (use an auth subdomain)
   - **Sender name:** `BizPilot AI`
4. Save, then send a test confirmation from the app.
5. Open **Authentication → Rate Limits** and raise the default custom-SMTP cap (starts at 30/hour) to a level your provider allows.

> Never commit SMTP credentials. Configure them in the Supabase dashboard, or via the Management API with a token stored only in CI secrets.

### DNS checklist (at your domain registrar / Cloudflare)

| Record | Purpose |
|---|---|
| **SPF** | Authorize your provider, e.g. `v=spf1 include:_spf.provider.com ~all` (one SPF record only) |
| **DKIM** | Add the provider's DKIM keys; verify status in the provider dashboard |
| **DMARC** | Start `v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com`, then move to `quarantine` |
| **Custom Auth domain** (optional but recommended) | Supabase → Project Settings → Custom Domains, so links don't use a shared project domain |

Keep auth mail on `auth.yourdomain.com` and marketing on a separate subdomain. Never mix promotional content into confirmation emails.

---

## 2. Address quality rules (implemented in code)

- **Normalization:** every auth/contact email is trimmed and lowercased before storage or sending.
- **Strict validation:** length limits (254 total / 64 local), one `@`, valid domain labels, alphabetic TLD, no leading/trailing/double dots.
- **Typo detection:** common mistakes (`gmial.com`, `gmail.con`, `yahoo.con`, `hotmial.com`, …) show a "Did you mean …?" hint before a confirmation email is wasted.
- **Contact emails:** the Add Client form rejects malformed addresses; the API schema (`server/src/routes/contacts.ts`) trims, lowercases and validates on create/update.
- **Demo addresses** (`demo@bizpilot.ai`, `user@bizpilot.ai`) only exist in guest mode and cannot receive mail.

Shared logic: `client/src/lib/email.ts`.

## 3. Workflow verification

- Signup/login normalize the address before calling Supabase Auth.
- Confirmation resend is limited by a **60-second client cooldown** (`client/src/hooks/use-resend-cooldown.ts`) and only runs for a valid address.
- Email confirmation stays **enabled**; do not disable it to work around delivery issues.
- The signup success screen tells users to check spam and warns that non-existent inboxes cause bounces.
- A dev-only notice on signup reminds developers to use a test inbox, never a customer address.

## 4. Local development rules

Never point local testing at customer or live addresses.

**Option A — Supabase local stack (recommended):**

```bash
supabase start   # Mailpit UI: http://127.0.0.1:54324
```

All auth mail is captured locally by Mailpit; nothing leaves the machine. Use this for confirmation/reset-flow testing.

**Option B — hosted project with your own test inbox:**

- Use plus-addressing you control: `you+bizpilot-test@yourdomain.com`.
- Or a dedicated test mailbox (e.g. a free inbox created only for QA).
- Do **not** sign up with `test@example.com`, `foo@bar.com`, or a stranger's address — these bounce and damage sender reputation.
- Avoid repeatedly clicking "Resend"; the 60-second cooldown is there for a reason.
- With default Supabase SMTP, only organization team addresses are accepted anyway.

## 5. Monitor delivery health

- Provider dashboard: delivery, bounce, complaint and suppression metrics.
- Targets: **bounce rate < 2%**, **complaint rate < 0.1%**; pause sends and investigate above that.
- Supabase Dashboard → **Authentication → Logs** for auth email errors.
- Remove or correct invalid contact emails; never re-send to hard-bounced addresses.
- Keep a backup SMTP provider configured for outages or reputation incidents.

## 6. Abuse controls (bots cause most bounces/complaints)

- Enable **CAPTCHA** in Supabase Auth settings (Turnstile/hCaptcha).
- Keep email confirmations on and rate limits realistic.
- Watch signup spikes; consider a waitlist during launches.
- Prefer OAuth/social sign-in where possible to reduce email volume.

## 7. Quick checklist

- [ ] Custom SMTP enabled with verified domain
- [ ] SPF + DKIM + DMARC passing
- [ ] Sender is `no-reply@auth.yourdomain.com`, not a personal mailbox
- [ ] Auth rate limit raised above the 30/hour default
- [ ] Confirmation redirect allowlist contains only real app URLs (`/login`)
- [ ] Local tests use Mailpit or a dedicated test inbox
- [ ] Bounce/complaint monitoring and suppression process in place
- [ ] CAPTCHA enabled before public launch
