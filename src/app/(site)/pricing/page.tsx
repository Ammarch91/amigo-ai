import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bot, Receipt, Sparkles } from "lucide-react";
import { listPublishedPlans } from "@/lib/catalog";
import { getAgentTemplate } from "@/lib/agent-templates";
import { getSession } from "@/lib/session";
import { PageHero } from "@/components/site/page-hero";
import { PricingPlans } from "@/components/site/pricing-plans";
import { PlanComparison } from "@/components/site/plan-comparison";

export const metadata: Metadata = { title: "Pricing" };

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const plans = await listPublishedPlans();
  const params = await searchParams;
  const template = params.template?.trim() || null;
  const selectedTemplate = template ? getAgentTemplate(template) : null;
  const session = await getSession();

  return (
    <div>
      <PageHero
        eyebrow="Plans & pricing"
        icon={Receipt}
        title="Three simple plans"
        highlight="built to grow with you"
        description="Self-serve AI assistant plans with everything included. Every plan starts with a 14-day free trial, then bills automatically to your saved card, and can be cancelled anytime. Choose monthly or yearly billing to compare."
        primary={{ href: "#plans", label: "Compare plans" }}
        secondary={{
          href: selectedTemplate
            ? `/auth/sign-up?template=${encodeURIComponent(selectedTemplate.id)}`
            : "/auth/sign-up",
          label: "Start free trial",
        }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {selectedTemplate ? (
          <div className="brand-card mb-10 flex flex-wrap items-center justify-between gap-4 border-emerald-500/30 bg-emerald-500/5 p-5">
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="brand-icon-chip">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="brand-eyebrow">Your assistant</p>
                <p className="mt-1 truncate text-lg font-semibold text-white">
                  {selectedTemplate.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-zinc-400">
                  {selectedTemplate.description}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-200">
              {selectedTemplate.category}
            </span>
          </div>
        ) : null}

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

          <PricingPlans
            plans={plans}
            template={selectedTemplate ? selectedTemplate.id : null}
            signedIn={Boolean(session?.user)}
          />
        </section>

        <div className="mt-14">
          <PlanComparison plans={plans} />
        </div>

        <div className="brand-panel mt-14 flex flex-col items-start justify-between gap-4 p-7 sm:flex-row sm:items-center">
          <div>
            <p className="brand-eyebrow mb-2">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> No pressure
            </p>
            <h2 className="text-lg font-semibold text-white">Not ready to commit?</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Create an account and explore the dashboard. You only pick a plan when
              you are ready to publish your first assistant.
            </p>
          </div>
          <Link
            href={
              selectedTemplate
                ? `/auth/sign-up?template=${encodeURIComponent(selectedTemplate.id)}`
                : "/auth/sign-up"
            }
            className="brand-btn-secondary"
          >
            Create free account <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
