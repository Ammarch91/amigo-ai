import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, eq, isNull } from "drizzle-orm";
import { Bot, Check, CircleAlert, Lock, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { pricingPackages } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { getUserPlan, planPriceForInterval, resolveLimitsFromPackage } from "@/lib/plans";
import { formatMoney } from "@/lib/format";
import { normalizeInterval } from "@/lib/billing";
import { stripeConfigured, stripeMode, STRIPE_TRIAL_DAYS } from "@/lib/stripe";
import { getAgentTemplate } from "@/lib/agent-templates";
import { PaymentMethodForm } from "@/components/subscribe/payment-method-form";

export const metadata: Metadata = { title: "Start your subscription" };

export default async function SubscribePaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; billing?: string; canceled?: string; template?: string }>;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const params = await searchParams;
  const slug = params.plan?.trim();
  if (!slug) redirect("/pricing");

  const templateId = params.template?.trim() || null;
  const template = templateId ? getAgentTemplate(templateId) : null;

  const allPlans = await db
    .select()
    .from(pricingPackages)
    .where(and(eq(pricingPackages.isPublished, true), isNull(pricingPackages.serviceId)))
    .orderBy(asc(pricingPackages.sortOrder), asc(pricingPackages.id));

  const plan = allPlans.find((p) => p.slug === slug);
  if (!plan) redirect("/pricing");

  const current = await getUserPlan(session.user.id);
  if (current.hasAccess) {
    redirect(templateId ? `/start?template=${encodeURIComponent(templateId)}` : "/dashboard/plan");
  }

  const interval = normalizeInterval(params.billing);
  const priceCents = planPriceForInterval(plan, interval);
  const resolved = resolveLimitsFromPackage(plan);
  const features = plan.features.slice(0, 6);
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
  const paymentsReady = stripeConfigured() && Boolean(publishableKey);

  const switchHref = (targetSlug: string, billing: string) => {
    const query = new URLSearchParams({ plan: targetSlug, billing });
    if (templateId) query.set("template", templateId);
    return `/subscribe/payment?${query.toString()}`;
  };

  return (
    <div className="brand-shell relative min-h-screen overflow-hidden px-4 py-10 sm:py-14">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="brand-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,black_55%,transparent)]" />
        <div className="absolute left-1/2 top-[-18%] h-[520px] w-[760px] -translate-x-1/2 rounded-full bg-emerald-700/15 blur-[130px]" />
        <div className="absolute bottom-[-22%] right-[-8%] h-[380px] w-[440px] rounded-full bg-teal-700/10 blur-[130px]" />
      </div>

      <div className="relative mx-auto w-full max-w-3xl">
        <div className="flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Amigo AI home">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-teal-700 shadow-lg shadow-emerald-900/40">
              <Bot className="h-6 w-6 text-white" aria-hidden="true" />
            </span>
            <span className="text-xl font-semibold tracking-tight text-white">
              Amigo <span className="brand-gradient-text">AI</span>
            </span>
          </Link>
        </div>

        <div className="brand-panel mt-8 p-6 sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Step 2 of 2
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Add your payment method
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            You won&apos;t be charged today. Save your card securely to start a {STRIPE_TRIAL_DAYS}-day
            free trial of the <span className="font-medium text-white">{plan.name}</span> plan. After
            the trial your subscription renews automatically until you cancel.
          </p>

          {params.canceled ? (
            <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Payment was cancelled. Your card was not charged — you can try again below.
            </p>
          ) : null}

          {stripeMode() === "test" ? (
            <p className="mt-4 flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-200">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Test mode.</strong> No real money moves. Use a Stripe test card like{" "}
                <span className="font-mono">4242 4242 4242 4242</span> with any future expiry and
                any CVC. Live keys are required to accept real payments.
              </span>
            </p>
          ) : null}

          {/* Billing interval toggle */}
          <div className="mt-6 inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-1 text-sm">
            {(["month", "year"] as const).map((value) => (
              <Link
                key={value}
                href={switchHref(plan.slug, value)}
                className={`rounded-lg px-4 py-1.5 transition ${
                  interval === value
                    ? "bg-gradient-to-r from-emerald-700 to-teal-700 font-medium text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {value === "month" ? "Monthly" : "Yearly"}
              </Link>
            ))}
          </div>

          {/* Selected plan summary */}
          <div className="relative mt-4 overflow-hidden rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.04] p-5">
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

            {template ? (
              <p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] px-3.5 py-2.5 text-sm text-emerald-100">
                <span className="text-zinc-400">Your assistant:</span>{" "}
                <span className="font-medium text-white">{template.name}</span>{" "}
                <span className="text-xs text-zinc-400">
                  — we&apos;ll set it up for you the moment your trial starts.
                </span>
              </p>
            ) : null}

            {features.length > 0 ? (
              <ul className="mt-4 grid gap-2 text-sm text-zinc-300 sm:grid-cols-2">
                {features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            <p className="mt-4 border-t border-white/[0.07] pt-3 text-xs text-zinc-500">
              After the {STRIPE_TRIAL_DAYS}-day trial:{" "}
              {formatMoney(priceCents, plan.currency)} every {interval}. Cancel anytime before the
              trial ends to avoid being charged.
            </p>
          </div>

          {/* All plans — switch any time */}
          <div className="mt-8">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Change plan</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Select a different plan — your trial starts with whichever you choose.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {allPlans.map((p) => {
                const pPrice = planPriceForInterval(p, interval);
                const isSelected = p.slug === plan.slug;
                return (
                  <div
                    key={p.id}
                    className={`flex flex-col rounded-2xl border p-4 ${
                      isSelected
                        ? "border-emerald-500/50 bg-emerald-500/[0.06]"
                        : "border-white/10 bg-white/[0.02]"
                    }`}
                  >
                    <p className="text-sm font-semibold text-white">{p.name}</p>
                    <p className="mt-1 text-lg font-bold text-white">
                      {formatMoney(pPrice, p.currency)}
                      <span className="text-xs font-normal text-zinc-500">/{interval}</span>
                    </p>
                    {isSelected ? (
                      <span className="mt-3 inline-flex items-center justify-center rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs font-medium text-emerald-200">
                        Selected
                      </span>
                    ) : (
                      <Link
                        href={switchHref(p.slug, interval)}
                        className="mt-3 inline-flex items-center justify-center rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white transition hover:border-emerald-500/40 hover:bg-white/5"
                      >
                        Switch to {p.name}
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6">
            {paymentsReady ? (
              <PaymentMethodForm
                packageId={plan.id}
                billingInterval={interval}
                planName={plan.name}
                publishableKey={publishableKey}
                templateId={templateId}
              />
            ) : (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                Payments are not configured yet. Please try again shortly.
              </p>
            )}
          </div>

          <div className="mt-6 flex justify-center">
            <Link
              href={templateId ? `/pricing?template=${encodeURIComponent(templateId)}` : "/pricing"}
              className="text-sm text-emerald-300 transition hover:text-emerald-200"
            >
              Back to pricing
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
