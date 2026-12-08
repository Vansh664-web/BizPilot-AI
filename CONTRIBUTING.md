# Contributing

Thanks for improving BizPilot AI. This repository is a small, opinionated TypeScript
monorepo — keep changes focused and match the style of the file you are touching.

## Development setup

```bash
git clone https://github.com/Vansh664-web/BizPilot-AI.git
cd BizPilot-AI
npm install
cp client/.env.example client/.env
cp server/.env.example server/.env
npm run dev
```

The web app runs on `http://localhost:5173`, the API on `http://localhost:3001`.
The demo at `/demo` and the local guest preview work without keys.

## Before opening a pull request

- Run `npm run typecheck` and `npm run build`.
- Describe the change and how you verified it.
- Keep secrets and real customer data out of commits, screenshots and logs.
- Add a migration to `supabase/schema.sql` if you change the database, and keep it idempotent.

## Conventions

| Area | Convention |
|---|---|
| UI | React function components, Tailwind v4 tokens in `client/src/index.css` |
| API | Express routers under `server/src/routes`, Zod validation, typed service layer |
| Errors | `{ error: { code, message } }` with an appropriate HTTP status |
| Money | Integer paise in the database, `₹` Indian numbering in the UI |
| Tenancy | Every business query is scoped by `business_id` after `requireAuth` + `requireBusiness` |

## Commit messages

Use conventional prefixes: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.
One logical change per commit.

## Reporting security issues

Do not open a public issue. See [SECURITY.md](./SECURITY.md).
