"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  CircleAlert,
  Loader2,
  Sparkles,
} from "lucide-react";
import { formatDate, formatMoney } from "@/lib/format";
import type { BillingCycle } from "@/lib/pricing";
import type { PlanFeatures, PlanLimits } from "@/lib/plans";
import { BillingToggle } from "@/components/site/billing-toggle";
import { EmptyState, StatusBadge } from "@/components/ui-blocks";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export type PlanChoice = {
  id: number;
  slug: string;
  name: string;
  description: string;
  monthlyPriceCents: number;
  yearlyPriceCents: number;
  currency: string;
  features: string[];
  isFeatured: boolean;
  sortOrder: number;
  limits: PlanLimits;
  featureFlags: PlanFeatures;
};

export type CurrentPlanState = {
  status: string;
  hasAccess: boolean;
  planName: string;
  planSlug: string | null;
  packageId: number | null;
  subscriptionNumber: string | null;
  amountCents: number;
  currency: string;
  interval: "month" | "year";
  nextBillingDate: string | null;
  startDate: string | null;
  cancelledAt: string | null;
  accessEndsAt: string | null;
  projectedAccessEnd: string;
  limits: PlanLimits;
  features: PlanFeatures;
  grandfather: boolean;
  paymentMethodBrand: string | null;
  paymentMethodLast4: string | null;
};

export type PlanUsage = {
  assistants: number;
  conversations: number;
  webhooks: number;
  leadRescue: { included: boolean; used: number; limit: number | null };
};

export type PlanHistoryRow = {
  id: number;
  date: string;
  product: string;
  amountCents: number;
  currency: string;
  method: string;
  status: string;
  href: string | null;
};

function limitSummary(limits: PlanLimits) {
  const assistants =
    limits.maxAssistants === null
      ? "Unlimited assistants"
      : `${limits.maxAssistants} assistant${limits.maxAssistants === 1 ? "" : "s"}`;
  const conversations =
    limits.monthlyConversations === null
      ? "Unlimited conversations"
      : `${limits.monthlyConversations.toLocaleString()} conversations/month`;
  return `${assistants}, ${conversations}`;
}

export function PlanOverview({
  initialCurrent,
  plans,
  usage,
  history,
}: {
  initialCurrent: CurrentPlanState;
  plans: PlanChoice[];
  usage: PlanUsage;
  history: PlanHistoryRow[];
}) {
  const [current, setCurrent] = useState(initialCurrent);
  const router = useRouter();
  const [cycleState, setCycleState] = useState<BillingCycle>(
    initialCurrent.interval === "year" ? "yearly" : "monthly",
  );
  const [pendingPlanId, setPendingPlanId] = useState<number | null>(null);
  const [confirmPlan, setConfirmPlan] = useState<PlanChoice | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hasSubscription = current.subscriptionNumber !== null;
  const cycle: BillingCycle = hasSubscription
    ? current.interval === "year"
      ? "yearly"
      : "monthly"
    : cycleState;
  const maxSavings = Math.max(
    0,
    ...plans.map((plan) => {
      if (plan.monthlyPriceCents <= 0 || plan.yearlyPriceCents <= 0) return 0;
      return Math.max(
        0,
        Math.round((1 - plan.yearlyPriceCents / (plan.monthlyPriceCents * 12)) * 100),
      );
    }),
  );
  const currentMonthlyEquivalent =
    current.interval === "year" ? current.amountCents / 12 : current.amountCents;

  async function switchPlan(plan: PlanChoice) {
    setPendingPlanId(plan.id);
    setError(null);
    setNotice(null);
    const resuming = current.status === "cancelled";
    try {
      const res = await fetch("/api/account/plan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId: plan.id }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not change your plan.");
      const data = json.data as {
        packageId: number;
        planName: string;
        planSlug: string;
        amountCents: number;
        currency: string;
        limits: PlanLimits;
        features: PlanFeatures;
      };
      setCurrent((prev) => ({
        ...prev,
        status: "active",
        hasAccess: true,
        planName: data.planName,
        planSlug: data.planSlug,
        packageId: data.packageId,
        amountCents: data.amountCents,
        currency: data.currency,
        cancelledAt: null,
        accessEndsAt: null,
        limits: data.limits,
        features: data.features,
        grandfather: false,
      }));
      setNotice(
        resuming
          ? `Your ${data.planName} plan is active again and will renew on your next billing date.`
          : `You're now on ${data.planName}. Your new limits apply right away, and Stripe will prorate the difference on your next invoice.`,
      );
      toast.success(resuming ? `Resumed ${data.planName}` : `Switched to ${data.planName}`);
      setConfirmPlan(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not change your plan.";
      setError(message);
      toast.error(message);
      setConfirmPlan(null);
    } finally {
      setPendingPlanId(null);
    }
  }

  async function subscribe(plan: PlanChoice) {
    setPendingPlanId(plan.id);
    setError(null);
    setNotice(null);
    router.push(
      `/subscribe/payment?plan=${encodeURIComponent(plan.slug)}&billing=${cycle === "yearly" ? "year" : "month"}`,
    );
    setPendingPlanId(null);
  }

  async function cancelPlan() {
    setCancelling(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/account/plan/cancel", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not cancel your plan.");
      const data = json.data as { accessEndsAt: string };
      setCurrent((prev) => ({
        ...prev,
        status: "cancelled",
        cancelledAt: new Date().toISOString(),
        accessEndsAt: data.accessEndsAt,
      }));
      setNotice(
        `Your plan is cancelled. Access continues until ${formatDate(data.accessEndsAt)}, and you won't be invoiced again.`,
      );
      toast.success("Plan cancelled");
      setCancelOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not cancel your plan.";
      setError(message);
      toast.error(message);
      setCancelOpen(false);
    } finally {
      setCancelling(false);
    }
  }

  function planAction(plan: PlanChoice) {
    const isCurrent =
      current.hasAccess && current.planSlug === plan.slug && current.status !== "cancelled";
    const resumable =
      hasSubscription && current.status === "cancelled" && current.planSlug === plan.slug;
    const pending = pendingPlanId === plan.id;

    if (!hasSubscription) {
      const featured = plan.isFeatured;
      const pending = pendingPlanId === plan.id;
      return (
        <button
          type="button"
          disabled={pendingPlanId !== null}
          onClick={() => void subscribe(plan)}
          className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition disabled:opacity-60 ${
            featured
              ? "brand-glow bg-gradient-to-r from-emerald-700 to-teal-700 text-white hover:opacity-90"
              : "border border-white/15 text-white hover:border-emerald-500/40 hover:bg-white/5"
          }`}
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Start {plan.name} free trial <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      );
    }

    if (isCurrent) {
      return (
        <button
          type="button"
          disabled
          className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300"
        >
          <Check className="h-4 w-4" aria-hidden="true" /> Current plan
        </button>
      );
    }

    const downgrade =
      !resumable && plan.monthlyPriceCents < currentMonthlyEquivalent && current.hasAccess;
    return (
      <button
        type="button"
        disabled={pendingPlanId !== null}
        onClick={() => {
          if (downgrade) setConfirmPlan(plan);
          else void switchPlan(plan);
        }}
        className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition disabled:opacity-60 ${
          plan.isFeatured && !downgrade
            ? "brand-glow bg-gradient-to-r from-emerald-700 to-teal-700 text-white hover:opacity-90"
            : "border border-white/15 text-white hover:border-emerald-500/40 hover:bg-white/5"
        }`}
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {resumable
          ? `Resume ${plan.name}`
          : downgrade
            ? `Downgrade to ${plan.name}`
            : `Upgrade to ${plan.name}`}
      </button>
    );
  }

  const statusLabel =
    current.status === "cancelled"
      ? "Cancelled"
      : current.status === "past_due"
        ? "Payment due"
        : current.status === "expired"
          ? "Expired"
          : current.status === "trialing"
            ? "Trialing"
            : current.status === "active"
              ? "Active"
              : "Inactive";

  return (
    <div className="space-y-8">
      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          {notice}
        </p>
      ) : null}

      <section className="brand-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-zinc-500">Current plan</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold tracking-tight text-white">
                {current.hasAccess ? current.planName : "No active plan"}
              </h2>
              <StatusBadge status={current.hasAccess ? current.status : current.status === "none" ? "cancelled" : current.status} />
              <span className="text-xs text-zinc-500">{statusLabel}</span>
            </div>
            {current.subscriptionNumber ? (
              <p className="mt-1 text-xs text-zinc-500">
                Subscription {current.subscriptionNumber}
                {current.startDate ? ` · started ${formatDate(current.startDate)}` : ""}
              </p>
            ) : null}
          </div>
          {current.hasAccess && current.status !== "cancelled" ? (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              disabled={cancelling}
              className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 px-4 py-2 text-sm text-red-300 transition hover:bg-red-500/10 disabled:opacity-60"
            >
              Cancel plan
            </button>
          ) : null}
        </div>

        {current.hasAccess ? (
          <div className="mt-5 grid gap-4 border-t border-white/10 pt-5 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-zinc-500">Price</p>
              <p className="mt-1 text-white">
                {formatMoney(current.amountCents, current.currency)} /{" "}
                {current.interval === "year" ? "year" : "month"}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-zinc-500">
                {current.status === "cancelled" ? "Access ends" : "Next invoice"}
              </p>
              <p className="mt-1 text-white">
                {current.status === "cancelled"
                  ? formatDate(current.accessEndsAt ?? current.projectedAccessEnd)
                  : formatDate(current.nextBillingDate)}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-zinc-500">Billing</p>
              <p className="mt-1 text-white">
                {current.paymentMethodLast4
                  ? `${current.paymentMethodBrand ? current.paymentMethodBrand.replace(/^./, (c) => c.toUpperCase()) : "Card"} •••• ${current.paymentMethodLast4}`
                  : "Saved card"}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">Charged automatically by Stripe</p>
            </div>
          </div>
        ) : (
          <p className="mt-4 border-t border-white/10 pt-4 text-sm text-zinc-400">
            {current.status === "past_due"
              ? "Your last payment failed. Update your card from the Stripe billing portal link in your receipt email, or contact support, to restore access."
              : current.status === "cancelled" || current.status === "expired"
                ? "Your plan has ended. Choose a plan below to turn your assistants and paid features back on."
                : "Choose a plan below to publish assistants, run conversations and unlock integrations."}
          </p>
        )}

        {current.hasAccess ? (
          <p className="mt-4 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs text-zinc-500">
            {current.status === "cancelled"
              ? `Your plan won't renew. Access ends on ${formatDate(current.accessEndsAt ?? current.projectedAccessEnd)} — you can resume or switch plans any time before then.`
              : "Your saved card is charged automatically each period by Stripe. Cancel anytime and you won't be charged again."}
          </p>
        ) : null}

        {current.grandfather ? (
          <p className="mt-3 text-xs text-zinc-500">
            You&apos;re on a legacy plan, so your current limits stay unlocked.
          </p>
        ) : null}
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Usage this month
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <UsageCard
            label="Published assistants"
            used={usage.assistants}
            limit={current.hasAccess ? current.limits.maxAssistants : 0}
            hasAccess={current.hasAccess}
            description="Assistants set to Ready on your projects."
          />
          <UsageCard
            label="Conversations this month"
            used={usage.conversations}
            limit={current.hasAccess ? current.limits.monthlyConversations : 0}
            hasAccess={current.hasAccess}
            description="Resets on the 1st of each month."
          />
          <div className="brand-card p-5">
            <p className="text-sm font-medium text-white">Webhooks</p>
            {current.hasAccess ? (
              <p className="mt-2 text-2xl font-semibold text-white">
                {current.limits.maxWebhooks === null
                  ? "Unlimited"
                  : `${current.limits.maxWebhooks} per project`}
              </p>
            ) : (
              <p className="mt-2 text-sm text-zinc-400">Not included</p>
            )}
            <p className="mt-1 text-xs text-zinc-500">
              {usage.webhooks} configured across your projects.
            </p>
            {!current.hasAccess || current.limits.maxWebhooks === 0 ? (
              <Link href="#plans" className="mt-3 inline-block text-xs text-emerald-300 hover:text-emerald-200">
                See plans
              </Link>
            ) : null}
          </div>
          <div className="brand-card p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-white">Lead Rescue leads</p>
              {usage.leadRescue.included &&
              usage.leadRescue.limit !== null &&
              usage.leadRescue.used >= usage.leadRescue.limit ? (
                <Link
                  href="#plans"
                  className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-200"
                >
                  Upgrade
                </Link>
              ) : null}
            </div>
            {usage.leadRescue.included ? (
              <>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-white">
                  {usage.leadRescue.used.toLocaleString()}{" "}
                  <span className="text-sm font-normal text-zinc-500">
                    {usage.leadRescue.limit === null
                      ? "leads this month"
                      : `of ${usage.leadRescue.limit.toLocaleString()} used`}
                  </span>
                </p>
                {usage.leadRescue.limit !== null ? (
                  <Progress
                    value={
                      usage.leadRescue.limit > 0
                        ? Math.min(
                            100,
                            Math.round((usage.leadRescue.used / usage.leadRescue.limit) * 100),
                          )
                        : 100
                    }
                    className="mt-3 bg-white/10 [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-emerald-500 [&>[data-slot=progress-indicator]]:to-teal-500"
                  />
                ) : null}
                <p className="mt-2 text-xs text-zinc-500">
                  {usage.leadRescue.limit === null ? "Unlimited · " : ""}Leads enrolled in
                  automatic follow-ups this month.
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-zinc-400">Not included in your plan</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Growth and Scale include automatic AI follow-ups for unbooked leads.
                </p>
                <Link
                  href="#plans"
                  className="mt-3 inline-block text-xs text-emerald-300 hover:text-emerald-200"
                >
                  Compare plans
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section id="plans" className="scroll-mt-24">
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Plans
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              {hasSubscription
                ? "Switch any time — your new limits take effect right away and your next invoice reflects the new price."
                : "Start a 14-day free trial. Your card is saved securely via Stripe and billed automatically when the trial ends — cancel anytime."}
            </p>
          </div>
          {hasSubscription ? (
            <p className="text-xs text-zinc-500">
              You&apos;re billed {cycle === "yearly" ? "yearly" : "monthly"} on this subscription.
            </p>
          ) : (
            <BillingToggle value={cycleState} onChange={setCycleState} maxSavings={maxSavings} />
          )}
        </div>

        <div className="mt-6 grid items-stretch gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const price =
              cycle === "yearly" ? plan.yearlyPriceCents : plan.monthlyPriceCents;
            const isCurrent =
              current.hasAccess &&
              current.planSlug === plan.slug &&
              current.status !== "cancelled";
            return (
              <article
                key={plan.id}
                className={`brand-card relative flex flex-col p-6 ${
                  plan.isFeatured
                    ? "border-emerald-500/60 shadow-[0_0_60px_-25px_rgba(16,185,129,0.7)]"
                    : ""
                }`}
              >
                {plan.isFeatured && !isCurrent ? (
                  <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-700 to-teal-700 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white shadow-lg">
                    <Sparkles className="h-3 w-3" aria-hidden="true" /> Recommended
                  </span>
                ) : null}
                <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
                <p className="mt-1.5 text-xs text-zinc-500">{limitSummary(plan.limits)}</p>
                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold tracking-tight text-white tabular-nums">
                    {formatMoney(price, plan.currency)}
                  </span>
                  <span className="text-sm text-zinc-400">
                    /{cycle === "yearly" ? "year" : "month"}
                  </span>
                </div>
                {plan.features.length > 0 ? (
                  <ul className="mt-5 flex-1 space-y-2.5 text-sm text-zinc-300">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex-1" />
                )}
                {planAction(plan)}
              </article>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Payment history
        </h2>
        <div className="mt-3">
          {history.length === 0 ? (
            <EmptyState
              title="No payments yet"
              description="Invoices and payments for your subscription will appear here."
            />
          ) : (
            <div className="brand-card overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-4 py-3.5 font-medium">Date</th>
                    <th className="px-4 py-3.5 font-medium">Product</th>
                    <th className="px-4 py-3.5 text-right font-medium">Amount</th>
                    <th className="px-4 py-3.5 font-medium">Method</th>
                    <th className="px-4 py-3.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {history.map((row) => (
                    <tr key={row.id}>
                      <td className="whitespace-nowrap px-4 py-3.5 text-zinc-400">
                        {formatDate(row.date)}
                      </td>
                      <td className="px-4 py-3.5 text-zinc-200">
                        {row.href ? (
                          <Link href={row.href} className="hover:text-emerald-200">
                            {row.product}
                          </Link>
                        ) : (
                          row.product
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-zinc-200">
                        {formatMoney(row.amountCents, row.currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-zinc-400">
                        {row.method}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {confirmPlan ? (
        <AlertDialog open={Boolean(confirmPlan)} onOpenChange={(open) => !open && setConfirmPlan(null)}>
          <AlertDialogContent className="border-white/10 bg-[#111a28] text-white">
            <AlertDialogHeader>
              <AlertDialogTitle>Downgrade to {confirmPlan.name}?</AlertDialogTitle>
              <AlertDialogDescription className="text-zinc-400">
                Your limits change right away to {limitSummary(confirmPlan.limits)}. Any assistants,
                webhooks or integrations above the new limits stop working until you upgrade again.
                Your next invoice will be{" "}
                {formatMoney(
                  cycle === "yearly" ? confirmPlan.yearlyPriceCents : confirmPlan.monthlyPriceCents,
                  confirmPlan.currency,
                )}{" "}
                / {cycle === "yearly" ? "year" : "month"} — your saved card will be charged
                on the next billing date.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                className="rounded-xl border-white/15 bg-transparent text-white hover:bg-white/5"
                disabled={pendingPlanId !== null}
              >
                Keep current plan
              </AlertDialogCancel>
              <AlertDialogAction
                className="rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 text-white hover:opacity-90"
                disabled={pendingPlanId !== null}
                onClick={(event) => {
                  event.preventDefault();
                  void switchPlan(confirmPlan);
                }}
              >
                {pendingPlanId === confirmPlan.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Downgrade to {confirmPlan.name}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}

      <AlertDialog open={cancelOpen} onOpenChange={(open) => !open && setCancelOpen(false)}>
        <AlertDialogContent className="border-white/10 bg-[#111a28] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel your plan?</AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              Your plan stays active until {formatDate(current.projectedAccessEnd)} and you won&apos;t
              be invoiced again. After that, your assistants stop responding and paid features lock
              until you choose a plan again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              className="rounded-xl border-white/15 bg-transparent text-white hover:bg-white/5"
              disabled={cancelling}
            >
              Keep my plan
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-red-600 text-white hover:bg-red-500"
              disabled={cancelling}
              onClick={(event) => {
                event.preventDefault();
                void cancelPlan();
              }}
            >
              {cancelling ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Cancel plan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function UsageCard({
  label,
  used,
  limit,
  hasAccess,
  description,
}: {
  label: string;
  used: number;
  limit: number | null;
  hasAccess: boolean;
  description: string;
}) {
  if (!hasAccess) {
    return (
      <div className="brand-card p-5">
        <p className="text-sm font-medium text-white">{label}</p>
        <p className="mt-2 text-sm text-zinc-400">No active plan</p>
        <p className="mt-1 text-xs text-zinc-500">{description}</p>
        <Link href="#plans" className="mt-3 inline-block text-xs text-emerald-300 hover:text-emerald-200">
          See plans
        </Link>
      </div>
    );
  }

  if (limit === null) {
    return (
      <div className="brand-card p-5">
        <p className="text-sm font-medium text-white">{label}</p>
        <p className="mt-2 text-2xl font-semibold text-white">{used.toLocaleString()} used</p>
        <p className="mt-1 text-xs text-zinc-500">Unlimited on your plan · {description}</p>
      </div>
    );
  }

  const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;
  const near = limit > 0 && used / limit >= 0.8;
  const atLimit = limit === 0 || used >= limit;

  return (
    <div className="brand-card p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-white">{label}</p>
        {atLimit ? (
          <Link href="#plans" className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-200">
            Upgrade
          </Link>
        ) : near ? (
          <Link href="#plans" className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-200">
            Need more?
          </Link>
        ) : null}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-white">
        {used.toLocaleString()}{" "}
        <span className="text-sm font-normal text-zinc-500">
          of {limit.toLocaleString()} used
        </span>
      </p>
      <Progress
        value={percent}
        className="mt-3 bg-white/10 [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-emerald-500 [&>[data-slot=progress-indicator]]:to-teal-500"
      />
      <p className="mt-2 text-xs text-zinc-500">{description}</p>
    </div>
  );
}
