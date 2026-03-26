export const PLANS = {
  starter: { label: "Starter", priceUsd: 49, envKey: "STRIPE_PRICE_STARTER" as const },
  pro: { label: "Pro", priceUsd: 99, envKey: "STRIPE_PRICE_PRO" as const },
  unlimited: { label: "Unlimited", priceUsd: 199, envKey: "STRIPE_PRICE_UNLIMITED" as const },
} as const;

export type PlanKey = keyof typeof PLANS;

export function getStripePriceId(plan: PlanKey): string | null {
  const key = PLANS[plan].envKey;
  return process.env[key] ?? null;
}
