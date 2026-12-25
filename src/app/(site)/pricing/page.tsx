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
        description="Complete AI automation packages with everything included. Choose monthly or yearly billing — every plan is invoiced manually via Payoneer, with nothing charged automatically."
        primary={{ href: "#plans", label: "Compare plans" }}
        secondary={{ href: "/request-quote", label: "Request a custom quote" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <section id="plans" className="scroll-mt-24">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Pick the plan that fits
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
              Every plan covers setup, delivery and ongoing support. Switch between
              monthly and yearly billing to compare prices.
            </p>
          </div>

          <PricingPlans plans={plans} />
        </section>

        <div className="brand-card mt-14 flex flex-col items-start justify-between gap-4 p-7 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-white">Need a custom quote?</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Scoped pricing for one-off builds, multi-system integrations and
              enterprise workflows.
            </p>
          </div>
          <Link
            href="/request-quote"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
          >
            Request a quotation <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
