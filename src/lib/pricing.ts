export type BillingCycle = "monthly" | "yearly";

export type PublicPricingPlan = {
  id: number;
  slug: string;
  name: string;
  description: string;
  monthlyPriceCents: number;
  yearlyPriceCents: number;
  priceCents: number;
  setupPriceCents: number;
  currency: string;
  features: string[];
  deliveryDays: number | null;
  isFeatured: boolean;
};

export function planPriceCents(plan: PublicPricingPlan, cycle: BillingCycle) {
  return cycle === "yearly" ? plan.yearlyPriceCents : plan.monthlyPriceCents;
}

export function planSavingsPercent(plan: PublicPricingPlan) {
  if (plan.monthlyPriceCents <= 0 || plan.yearlyPriceCents <= 0) return 0;
  const fullYear = plan.monthlyPriceCents * 12;
  return Math.max(0, Math.round((1 - plan.yearlyPriceCents / fullYear) * 100));
}

export function orderHref(slug: string, cycle: BillingCycle) {
  return `/order?package=${encodeURIComponent(slug)}&billing=${cycle}`;
}
