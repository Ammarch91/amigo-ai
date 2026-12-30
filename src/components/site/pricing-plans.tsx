"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { formatMoney } from "@/lib/format";
import {
  planPriceCents,
  planSavingsPercent,
  type BillingCycle,
  type PublicPricingPlan,
} from "@/lib/pricing";
import { BillingToggle } from "./billing-toggle";

export function PricingPlans({
  plans,
  template = null,
  signedIn = false,
}: {
  plans: PublicPricingPlan[];
  template?: string | null;
  signedIn?: boolean;
}) {
  const [billing, setBilling] = useState<BillingCycle>("monthly");
  const maxSavings = Math.max(0, ...plans.map(planSavingsPercent));
  const billingParam = billing === "yearly" ? "year" : "month";

  if (plans.length === 0) {
    return (
      <div className="brand-card p-8 text-center">
        <span className="brand-icon-chip mx-auto">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="mt-4 text-base font-semibold text-white">Pricing is being updated</p>
        <p className="mt-1 text-sm text-zinc-400">Please check back shortly.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col items-center gap-3">
        <BillingToggle value={billing} onChange={setBilling} maxSavings={maxSavings} />
        <p className="max-w-xl text-center text-xs leading-relaxed text-zinc-500">
          {billing === "yearly" ? "Billed annually. " : "Billed monthly. "}
          Every plan starts with a 14-day free trial — cancel anytime, no card required.
        </p>
      </div>

      <div className="mt-10 grid items-stretch gap-6 md:grid-cols-3">
        {plans.map((plan) => {
          const price = planPriceCents(plan, billing);
          const savings = planSavingsPercent(plan);
          const monthlyEquivalent = Math.round(plan.yearlyPriceCents / 12);

          return (
            <article
              key={plan.id}
              className={`brand-card group relative flex flex-col p-6 transition duration-300 sm:p-7 ${
                plan.isFeatured
                  ? "border-violet-500/60 shadow-[0_0_60px_-25px_rgba(139,92,246,0.7)]"
                  : "hover:-translate-y-1 hover:border-violet-500/30"
              }`}
            >
              {plan.isFeatured && (
                <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white shadow-lg">
                  <Sparkles className="h-3 w-3" aria-hidden="true" /> Most popular
                </span>
              )}

              <h3 className="text-xl font-semibold text-white">{plan.name}</h3>
              <p className="mt-2 min-h-12 text-sm leading-relaxed text-zinc-400">
                {plan.description}
              </p>

              <div className="mt-6 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold tracking-tight text-white">
                  {formatMoney(price, plan.currency)}
                </span>
                <span className="text-sm text-zinc-400">
                  /{billing === "yearly" ? "year" : "month"}
                </span>
              </div>
              <div className="mt-2 min-h-10 text-xs leading-relaxed text-zinc-500">
                <p>
                  {billing === "yearly"
                    ? `Billed annually${savings > 0 ? ` · save ${savings}%` : ""}`
                    : "Billed monthly"}
                </p>
                {billing === "yearly" && plan.monthlyPriceCents > 0 && (
                  <p>Equivalent to {formatMoney(monthlyEquivalent, plan.currency)}/month</p>
                )}
              </div>

              {(plan.setupPriceCents > 0 || plan.deliveryDays) && (
                <div className="mt-2 space-y-1 text-xs text-zinc-500">
                  {plan.setupPriceCents > 0 && (
                    <p>+ {formatMoney(plan.setupPriceCents, plan.currency)} one-time setup</p>
                  )}
                  {plan.deliveryDays ? <p>Launch in about {plan.deliveryDays} days</p> : null}
                </div>
              )}

              {plan.features.length > 0 && (
                <ul className="mt-6 flex-1 space-y-3 text-sm text-zinc-300">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-violet-400"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              )}

              <Link
                href={
                  signedIn
                    ? `/subscribe/payment?plan=${encodeURIComponent(plan.slug)}&billing=${billingParam}${
                        template ? `&template=${encodeURIComponent(template)}` : ""
                      }`
                    : `/auth/sign-up?plan=${encodeURIComponent(plan.slug)}&billing=${billingParam}${
                        template ? `&template=${encodeURIComponent(template)}` : ""
                      }`
                }
                className={`mt-7 w-full ${
                  plan.isFeatured ? "brand-btn-primary brand-glow" : "brand-btn-secondary"
                }`}
              >
                Start {plan.name} free trial <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
