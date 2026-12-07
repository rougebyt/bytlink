# BytLink

A client portal for freelancers and small studios built with Next.js App Router, Supabase, and Stripe. Share projects, deliverable files, and multi-currency invoices with clients through token-gated portal links and hosted Stripe Checkout pages.

## Features

- **Client & Project Management:** Manage clients, Kanban project statuses (`todo`, `progress`, `review`, `done`), and activity feeds.
- **Token-Gated Client Portal (`/portal/[token]`):** Share expiring or persistent portal links where clients can inspect project status, download deliverables, and pay invoices without creating an account.
- **Private File Sharing:** Deliverables are stored in a private Supabase Storage bucket (`project-files`), validated against a file type/magic-byte allowlist, enforced against plan storage quotas, and served via short-lived signed URLs.
- **Multi-Currency Stripe Invoicing (`/pay/[invoiceId]`):** Create invoices in 17 Stripe-supported currencies (including zero-decimal currencies like `JPY`) with webhook-verified payment state transitions and replay protection.
- **Analytics & Exchange Rates:** Track 6-month revenue per currency and approximate USD totals populated via the `/api/cron/refresh-rates` cron job.

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Backend & Auth:** Supabase (PostgreSQL, Row-Level Security, Supabase Auth SSR, Storage)
- **Payments:** Stripe Checkout & Webhooks
- **Charts & UI:** Recharts, Tailwind CSS, Lucide Icons
- **Testing:** Vitest

## Local Setup

### 1. Prerequisites

- Node.js 20+
- [Supabase CLI](https://supabase.com/docs/guides/cli) (for local Postgres/Auth/Storage)
- A [Stripe](https://stripe.com) account (test keys + Stripe CLI for local webhook testing)
- An [ExchangeRate-API](https://www.exchangerate-api.com/) key (optional, for the exchange-rate cron route)

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

| Variable | Description |
| :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Base URL of your deployment (e.g. `http://localhost:3000`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project API URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only, never expose to the client) |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (`whsec_...`) |
| `STRIPE_PRO_PRICE_ID` | Stripe recurring Price ID for the Pro plan ($29/mo) |
| `STRIPE_AGENCY_PRICE_ID` | Stripe recurring Price ID for the Agency plan ($59/mo) |
| `EXCHANGE_RATE_API_KEY` | API key for `v6.exchangerate-api.com` |
| `CRON_SECRET` | Bearer secret required by `GET /api/cron/refresh-rates` |

### 4. Start Supabase and apply migrations

```bash
supabase start
supabase db reset
```

Migrations live in `supabase/migrations/` and configure tables, RLS policies, storage bucket policies, and triggers protecting billing fields and paid invoices.

### 5. Run the development server

```bash
npm run dev
```

For local Stripe webhook testing (handles both invoice payments and subscription lifecycle events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`):

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

## Scripts

```bash
npm run dev        # Start Next.js dev server
npm run build      # Production build
npm run typecheck  # TypeScript check (tsc --noEmit)
npm run test       # Run Vitest unit/integration tests
npm run lint       # Run Next.js ESLint
```

## Security Notes

- Invoice payment state (`status = 'paid'`, `paid_at`, `stripe_session_id`) is updated only from verified Stripe webhook events (`/api/webhooks/stripe`) using `STRIPE_WEBHOOK_SECRET`, currency/amount checks, `payment_status === 'paid'`, `webhook_logs` event deduplication, and database triggers.
- Paid invoices cannot be edited or deleted via Server Actions or authenticated database queries.
- `GET /api/cron/refresh-rates` fails closed if `CRON_SECRET` is missing or the `Authorization: Bearer <CRON_SECRET>` header does not match.

## License

[MIT](./LICENSE)
