import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Receipt } from "lucide-react";
import { listPublishedPlans } from "@/lib/catalog";
import { PageHero } from "@/components/site/page-hero";
import { PricingPlans } from "@/components/site/pricing-plans";

export const metadata: Metadata = { title: "Pricing" };

export default async function PricingPage() {
  const plans = await listPublishedPlans();

  return (
    <div>
      <PageHero
        eyebrow="Plans & pricing"
        icon={Receipt}
        title="Three simple plans"
        highlight="built to grow with you"
        description="Self-serve AI assistant plans with everything included. Every plan starts with a 14-day free trial, then bills automatically to your saved card, and can be cancelled anytime. Choose monthly or yearly billing to compare."
        primary={{ href: "#plans", label: "Compare plans" }}
        secondary={{ href: "/auth/sign-up", label: "Start free trial" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <section id="plans" className="scroll-mt-24">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Pick the plan that fits
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
              Every plan includes your own dashboard, assistant builder and support
              tools. Start a free trial, then switch between monthly and yearly
              billing to compare prices.
            </p>
          </div>

          <PricingPlans plans={plans} />
        </section>

        <div className="brand-card mt-14 flex flex-col items-start justify-between gap-4 p-7 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-white">Not ready to commit?</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Create an account and explore the dashboard. You only pick a plan when
              you are ready to publish your first assistant.
            </p>
          </div>
          <Link
            href="/auth/sign-up"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
          >
            Create free account <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
