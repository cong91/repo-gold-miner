# Template: Next.js + Stripe + Auth

## Core stack
- Next.js (App Router)
- TypeScript
- Auth.js
- Stripe Checkout + Customer Portal
- Prisma + PostgreSQL

## Required files
- app/api/webhooks/stripe/route.ts
- app/(app)/settings/billing/page.tsx
- lib/auth.ts
- lib/stripe.ts
- lib/subscription.ts
- middleware.ts

## Notes
- Verify Stripe webhooks with STRIPE_WEBHOOK_SECRET
- Enforce subscription checks at server layer
- Keep plan limits in one source-of-truth config
