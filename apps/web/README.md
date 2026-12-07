# Yagnika — Web app & Admin console

Next.js 16 (App Router, Turbopack) + React 19 + TypeScript (strict) + Tailwind CSS v4, on the shared
Supabase backend. Devotees book poojas, Pandits receive live leads, and admins run verification,
catalogue, Samagri, transactions and platform settings.

## Setup

```bash
# from the monorepo root
supabase start && supabase db reset           # schema + seed (local demo accounts)
cd apps/web
cp .env.example .env.local                    # fill from `supabase status`
npm install
npm run dev                                   # http://localhost:3000
```

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase API URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `NEXT_PUBLIC_SITE_URL` | Public origin (metadata / OpenGraph) |

Demo sign-in (local): Email OTP for `admin@example.com`, `devotee@example.com`,
`pandit.raghav@example.com`, `pandit.venkat@example.com` (active) or `pandit.mukund@example.com`
(awaiting payment). Codes arrive in Mailpit at http://127.0.0.1:54324.

Payments need the `create-payment` and `razorpay-webhook` edge functions running with Razorpay test
keys (`npm run functions:serve` at the root). The browser never marks anything paid — it waits for
the webhook to flip `payments.status` (realtime + polling).

## Scripts

`npm run dev` · `npm run build` · `npm start` · `npm run typecheck` · `npm run lint`

## Structure

```
app/                 routes (public, /login, /auth/*, /onboarding/role, /user/*, /priest/*, /admin/*)
proxy.ts             session refresh + role-based route protection (Next 16's renamed middleware)
lib/                 Supabase clients (browser/server/proxy), auth guards, data loaders, helpers
components/          brand (Logo from shared geometry, diya, mandala, pooja art), booking, priest,
                     payments (useRazorpay), panchang, pooja, ui
```

`@yagnika/shared` (packages/shared, linked with `file:`) supplies brand tokens, row types, Panchang
and muhurat engines, pricing, Samagri grouping/print HTML and contact helpers; `next.config.ts`
transpiles it and points Turbopack / output tracing at the monorepo root.

Role rules: `/user/*` → USER or ADMIN, `/priest/*` → PRIEST, `/admin/*` → ADMIN; no role →
`/onboarding/role`; signed out → `/login?next=…`. Every protected server component re-checks the
role, and Pandit pages additionally gate on profile → onboarding fee → admin approval.
