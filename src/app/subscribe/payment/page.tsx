import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { Bot, Check, CircleAlert, Lock, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { pricingPackages } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { getUserPlan, planPriceForInterval, resolveLimitsFromPackage } from "@/lib/plans";
import { formatMoney } from "@/lib/format";
import { normalizeInterval } from "@/lib/billing";
import { stripeConfigured, STRIPE_TRIAL_DAYS } from "@/lib/stripe";
import { CheckoutButton } from "@/components/subscribe/checkout-button";

export const metadata: Metadata = { title: "Start your subscription" };

export default async function SubscribePaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; billing?: string; canceled?: string }>;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const params = await searchParams;
  const slug = params.plan?.trim();
  if (!slug) redirect("/pricing");

  const rows = await db
    .select()
    .from(pricingPackages)
    .where(
      and(
        eq(pricingPackages.slug, slug),
        eq(pricingPackages.isPublished, true),
        isNull(pricingPackages.serviceId),
      ),
    )
    .limit(1);
  const plan = rows[0];
  if (!plan) redirect("/pricing");

  const current = await getUserPlan(session.user.id);
  if (current.hasAccess) redirect("/dashboard/plan");

  const interval = normalizeInterval(params.billing);
  const priceCents = planPriceForInterval(plan, interval);
  const resolved = resolveLimitsFromPackage(plan);
  const features = plan.features.slice(0, 6);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#05040a] px-4 py-10 sm:py-14">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute left-1/2 top-[-18%] h-[520px] w-[760px] -translate-x-1/2 rounded-full bg-violet-600/15 blur-[130px]" />
      </div>

      <div className="relative mx-auto w-full max-w-2xl">
        <div className="flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label="BotFlow AI home">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-lg shadow-violet-900/40">
              <Bot className="h-6 w-6 text-white" aria-hidden="true" />
            </span>
            <span className="text-xl font-semibold tracking-tight text-white">
              BotFlow <span className="brand-gradient-text">AI</span>
            </span>
          </Link>
        </div>

        <div className="mt-8 rounded-3xl border border-white/10 bg-[#0f0a1e] p-6 shadow-[0_40px_140px_-50px_rgba(139,92,246,0.55)] sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1 text-xs font-medium text-violet-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Step 2 of 2
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Start your {plan.name} free trial
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            You won&apos;t be charged today. We&apos;ll save your card securely and start a{" "}
            {STRIPE_TRIAL_DAYS}-day free trial. After the trial your subscription renews
            automatically until you cancel.
          </p>

          {params.canceled ? (
            <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Payment was cancelled. Your card was not charged — you can try again below.
            </p>
          ) : null}

          <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-lg font-semibold text-white">{plan.name}</p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {resolved.limits.maxAssistants === null
                    ? "Unlimited assistants"
                    : `${resolved.limits.maxAssistants} assistant${resolved.limits.maxAssistants === 1 ? "" : "s"}`}
                  {resolved.limits.monthlyConversations === null
                    ? " · unlimited conversations"
                    : ` · ${resolved.limits.monthlyConversations.toLocaleString()} conversations/mo`}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold tracking-tight text-white">
                  {formatMoney(priceCents, plan.currency)}
                </p>
                <p className="text-xs text-zinc-500">per {interval}</p>
              </div>
            </div>

            {features.length > 0 ? (
              <ul className="mt-4 grid gap-2 text-sm text-zinc-300 sm:grid-cols-2">
                {features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            <p className="mt-4 border-t border-white/10 pt-3 text-xs text-zinc-500">
              After the {STRIPE_TRIAL_DAYS}-day trial:{" "}
              {formatMoney(priceCents, plan.currency)} every {interval}. Cancel anytime before the
              trial ends to avoid being charged.
            </p>
          </div>

          <div className="mt-6">
            {stripeConfigured() ? (
              <CheckoutButton
                packageId={plan.id}
                billingInterval={interval}
                planName={plan.name}
              />
            ) : (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                Payments are not configured yet. Please try again shortly.
              </p>
            )}
          </div>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Card details are handled by Stripe.
            We never store your card number.
          </p>

          <div className="mt-6 flex justify-center">
            <Link href="/pricing" className="text-sm text-violet-300 transition hover:text-violet-200">
              Back to pricing
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
