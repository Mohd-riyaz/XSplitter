# XSplitter

Split expenses effortlessly with friends, family, and roommates. Rebuilt on the latest stack with a native iOS feel: solid grouped cards,
liquid-glass chrome, spring animations, a bottom tab bar / dock, bottom
sheets, and an animated "Hello, Araan 👋" greeting.

## Tech stack (v2)

| Layer | Tech |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack) |
| UI | React 19, Tailwind CSS v4, motion (framer-motion v14), Radix UI, lucide icons, recharts, sonner |
| Database | Supabase (PostgreSQL) via `@supabase/supabase-js` — service role key, server-side only |
| Language | TypeScript 5 (strict) |

## Getting started

1. **Install**
   ```bash
   npm install
   ```

2. **Configure environment** — copy `.env.example` to `.env.local` and fill in:
   ```bash
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=...
   ```

3. **Create the database schema** — open the Supabase SQL editor for your
   project and paste the contents of [`supabase/schema.sql`](supabase/schema.sql)
   (creates `groups`, `members`, `expenses`, `logs` + indexes + triggers + RLS).

4. **Run**
   ```bash
   npm run dev      # http://localhost:3000
   npm run build    # production build
   npm run typecheck
   ```

## Project structure

```
app/                  # Next.js App Router pages & API routes
  admin/              # Admin panel (dashboard, analytics, logs, login)
  api/                # REST API (groups, expenses, members, admin)
  groups/[groupId]/   # Group workspace
components/
  liquid/             # iOS design system (tab bar, dock, glass, greeting, sheets…)
  ui/                 # Radix-based primitives
lib/
  db.ts               # Supabase data-access layer (Postgres)
  api.ts              # route helpers (503 when DB not configured)
supabase/schema.sql   # PostgreSQL schema to paste into the Supabase SQL editor
proxy.ts              # admin route protection (Next 16 "proxy" convention)
```

## API overview

- `POST /api/groups` / `POST /api/groups/create` — create a group
- `GET|PUT|DELETE /api/groups/[groupId]` — read / update / delete a group
- `GET|POST /api/groups/[groupId]/expenses` — list / add expenses
- `DELETE /api/groups/[groupId]/expenses/[expenseId]` — remove an expense
- `POST /api/groups/[groupId]/members` — add a member
- `POST /api/admin/login` · `GET /api/admin/check-auth` · `POST /api/admin/logout`
- `GET /api/admin/dashboard` · `GET /api/admin/analytics?filter=week|month|year|all`
- `GET /api/admin/logs` · `POST /api/admin/logs/extract`

All group payloads keep the v1 camelCase contract (`_id`, `baseCurrency`,
`paidBy`, …) so existing clients keep working.
