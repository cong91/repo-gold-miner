import path from 'node:path';
import { writeText } from '../output/writer-extended.js';

export interface TemplateArtifact {
  name: string;
  filePath: string;
}

const NEXT_STRIPE_TEMPLATE = `# Template: Next.js + Stripe + Auth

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
`;

const LANDING_TEMPLATE = `# Template: Landing Page Structure

1. Hero
   - Headline (outcome-focused)
   - Subheadline (who + what + result)
   - CTA: Start Free / Book Demo

2. Problem → Solution
3. Feature pillars (3 blocks)
4. Proof (social proof / metrics)
5. Pricing teaser
6. FAQ
7. Final CTA
`;

const PRICING_TEMPLATE = `# Template: Pricing Page Structure

## Plans
- Free
- Pro
- Team
- Enterprise (contact sales)

## Required sections
- Feature comparison table
- Usage limits
- Billing FAQ
- Refund/cancel policy
- CTA buttons per plan

## Experiment suggestions
- Monthly vs annual default
- Trial length (7 or 14 days)
- Feature gating by persona
`;

export async function emitBlueprintTemplates(outputDir: string): Promise<TemplateArtifact[]> {
  const templateDir = path.resolve(outputDir, 'saas-blueprints', '_templates');

  const artifacts: Array<{ name: string; fileName: string; content: string }> = [
    { name: 'nextjs-stripe-template', fileName: 'nextjs-stripe-template.md', content: NEXT_STRIPE_TEMPLATE },
    { name: 'landing-page-template', fileName: 'landing-page-template.md', content: LANDING_TEMPLATE },
    { name: 'pricing-page-template', fileName: 'pricing-page-template.md', content: PRICING_TEMPLATE },
  ];

  const result: TemplateArtifact[] = [];
  for (const item of artifacts) {
    const filePath = path.resolve(templateDir, item.fileName);
    await writeText(filePath, item.content);
    result.push({ name: item.name, filePath });
  }

  return result;
}
