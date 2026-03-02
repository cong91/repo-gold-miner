import type { ViabilityRepoScore } from '../domain/types.js';

function pickTechStack(item: ViabilityRepoScore): string[] {
  const language = item.repo.language?.toLowerCase() ?? '';
  const stack = [
    'Next.js 15 (App Router)',
    'TypeScript',
    'PostgreSQL + Prisma',
    'Stripe Billing',
    'Auth.js (email + OAuth)',
    'Tailwind CSS + shadcn/ui',
    'Vercel deployment',
  ];

  if (language.includes('python')) {
    stack.push('Optional Python worker for data/ML jobs (FastAPI + Celery)');
  }

  if (item.signals.matchedCommercialKeywords.includes('api')) {
    stack.push('Public API layer (rate-limited) with API keys');
  }

  return stack;
}

function suggestPricingModel(item: ViabilityRepoScore): string {
  const text = `${item.repo.description} ${item.signals.matchedMarketKeywords.join(' ')}`.toLowerCase();
  if (text.includes('api') || text.includes('developer')) {
    return 'Usage-based + monthly base plan (e.g. $29 / $99 / $299)';
  }
  if (text.includes('analytics') || text.includes('dashboard') || text.includes('monitoring')) {
    return 'Tiered subscription (Starter / Pro / Team / Enterprise)';
  }
  if (text.includes('template') || text.includes('boilerplate')) {
    return 'One-time lifetime + optional annual updates';
  }
  return 'Freemium + Pro monthly subscription';
}

export function buildBlueprintMarkdown(item: ViabilityRepoScore): string {
  const stack = pickTechStack(item);
  const pricing = suggestPricingModel(item);

  return `# SaaS Blueprint — ${item.repo.fullName}

## 1) Opportunity Snapshot
- **Viability Score:** ${item.viabilityScore}
- **Verdict:** ${item.verdict}
- **Hot Score:** ${item.repo.hotScore}
- **Reason to build:** ${item.reasons[0] ?? 'Strong market pull and monetization potential.'}

## 2) Product Direction
- Build a focused micro-SaaS wedge around the strongest pain point from this repo's user base.
- Avoid cloning entire open-source scope; ship a paid, opinionated workflow.
- Start with one paid outcome metric (save time, increase conversion, reduce incidents, etc.).

## 3) Suggested Tech Stack
${stack.map((line) => `- ${line}`).join('\n')}

## 4) Project Scaffold Outline

tsx
apps/web/
  app/
    (marketing)/
      page.tsx                # Landing page
      pricing/page.tsx        # Pricing page
      blog/page.tsx           # Optional SEO
    (app)/
      dashboard/page.tsx      # Core product dashboard
      settings/billing/page.tsx
      settings/team/page.tsx
    api/
      webhooks/stripe/route.ts
      public/v1/route.ts
  components/
    landing/
    pricing/
    dashboard/
  lib/
    auth.ts
    stripe.ts
    db.ts
    feature-flags.ts
packages/
  ui/
  config/
  analytics/
infrastructure/
  migrations/
  monitoring/


## 5) Stripe + Auth Blueprint
- Use Stripe Checkout + Customer Portal for billing lifecycle.
- Gate premium features behind subscription status middleware.
- Keep pricing entities in code + mirrored in Stripe for release control.
- Auth.js for sign-in, then create customer record on first login.

## 6) Pricing Model Suggestion
- **Model:** ${pricing}
- **Starter:** single user / limited usage
- **Pro:** higher limits + integrations
- **Team:** seats, RBAC, collaboration, audit logs

## 7) Landing Page Copy Outline
- **Hero:** “Turn ${item.repo.name} into revenue-grade workflow for teams.”
- **Subheadline:** “From open-source utility to managed product with analytics, auth, and billing.”
- **Proof:** show metrics / social proof / GitHub traction (${item.repo.stars.toLocaleString()} stars).
- **CTA:** “Start free” + “Book demo”.

## 8) 14-Day Build Plan
1. Day 1-2: Define paid wedge and KPI, schema, auth and billing skeleton.
2. Day 3-5: Build core workflow and dashboard.
3. Day 6-8: Add Stripe plans, usage metering, and paywall guards.
4. Day 9-11: Landing + pricing + onboarding.
5. Day 12-14: QA, analytics, first beta cohort.

## 9) Risks & Mitigations
- **Risk:** High competition. **Mitigation:** focus on niche vertical and distribution channel.
- **Risk:** Scope creep. **Mitigation:** keep first release to one paid use case.
- **Risk:** OSS community mismatch. **Mitigation:** add value via managed hosting, integrations, and support.
`;
}

export function resolvePricingModel(item: ViabilityRepoScore): string {
  return suggestPricingModel(item);
}
