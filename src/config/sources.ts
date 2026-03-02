import type { SourceName } from '../domain/types.js';

export const SOURCE_PRIORITY: Record<SourceName, number> = {
  'github-search': 100,
  'github-trending': 90,
  'world-monitor': 60,
  'trust-mmr': 40,
};

export const COMMERCIAL_KEYWORDS = [
  'stripe',
  'payment',
  'saas',
  'billing',
  'api',
  'auth',
  'dashboard',
  'subscription',
] as const;

export const MONETIZATION_KEYWORDS = [
  'subscription',
  'pricing',
  'pro',
  'enterprise',
  'license',
  'paid',
  'billing',
  'checkout',
  'premium',
  'usage-based',
] as const;

export const MARKET_KEYWORDS = [
  'developer',
  'team',
  'productivity',
  'automation',
  'analytics',
  'security',
  'monitoring',
  'infrastructure',
  'ecommerce',
  'fintech',
  'marketing',
  'ai',
  'workflow',
  'customer',
] as const;

export const TECH_FEASIBILITY_POSITIVE_KEYWORDS = [
  'typescript',
  'javascript',
  'python',
  'node',
  'react',
  'next.js',
  'docker',
  'api',
  'sdk',
  'template',
] as const;

export const COMPETITION_HIGH_KEYWORDS = [
  'awesome',
  'list',
  'curated',
  'boilerplate',
  'starter',
  'clone',
  'tutorial',
  'free',
] as const;
