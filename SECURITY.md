# Security policy

## Supported versions

The `master` branch and the current Vercel deployment receive security fixes.

## Reporting a vulnerability

Please report suspected vulnerabilities privately using GitHub's
[private vulnerability reporting](https://github.com/Vansh664-web/BizPilot-AI/security/advisories/new).

Include the affected route or file, reproduction steps and the impact you expect.
Do not include real customer data or production credentials. You will get an
acknowledgement within a few days.

## Scope

In scope:

- Authentication and tenant isolation (`business_id` leakage between accounts)
- SQL injection, XSS, CSRF and SSRF in the Express API or React client
- Exposure of server-only secrets (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)
- RLS policy gaps in `supabase/schema.sql`
- Invoice/OCR upload handling and storage-bucket permissions

Out of scope:

- Findings from automated scanners without a demonstrated impact
- Missing headers on third-party domains
- Denial of service through unrealistic traffic volumes

## Secret handling

- Client variables must use the `VITE_` prefix and are public by definition.
- Server secrets live only in `server/.env` or the hosting provider's environment.
- If a key leaks, rotate it in Supabase / Google AI Studio and redeploy immediately.
