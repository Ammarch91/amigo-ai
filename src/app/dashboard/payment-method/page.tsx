import { CreditCard, CircleAlert } from "lucide-react";
import { PageHeader, SectionHeader } from "@/components/ui-blocks";
import { getSession } from "@/lib/session";
import { getUserPlan } from "@/lib/plans";
import { stripeConfigured, stripeMode, stripeTestKeyBlocked } from "@/lib/stripe";
import { UpdatePaymentMethodForm } from "@/components/dashboard/update-payment-method-form";

export const metadata = { title: "Payment method" };

export default async function PaymentMethodPage() {
  const session = await getSession();
  const plan = await getUserPlan(session!.user.id);
  const sub = plan.subscription;
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
  const ready = stripeConfigured() && Boolean(publishableKey);

  return (
    <div className="max-w-2xl">
      <PageHeader
        eyebrow="Billing"
        title="Payment method"
        icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
        description="Manage the card used for your subscription. If a payment failed, update your card here to keep your plan active."
      />

      <div className="space-y-6">
        {stripeTestKeyBlocked() ? (
          <p className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            A Stripe <strong>test key</strong> is configured in production. Card updates are
            disabled until a live key is set — test cards are for staging only.
          </p>
        ) : stripeMode() === "test" ? (
          <p className="flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-200">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Test mode.</strong> No real money moves. Use a Stripe test card like{" "}
              <span className="font-mono">4242 4242 4242 4242</span>. Live keys are required to
              accept real payments.
            </span>
          </p>
        ) : null}

        <div className="brand-card p-6">
          <SectionHeader title="Current card" />
          <div className="flex items-center gap-3">
            <span className="brand-icon-chip h-11 w-11 rounded-2xl">
              <CreditCard className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium text-white">
                {sub?.paymentMethodLast4
                  ? `${(sub.paymentMethodBrand ?? "Card").replace(/^./, (c) => c.toUpperCase())} •••• ${sub.paymentMethodLast4}`
                  : "No saved card yet."}
              </p>
              {sub?.stripeSubscriptionId ? (
                <p className="mt-0.5 text-xs text-zinc-500">
                  Subscription status: <span className="capitalize">{sub.status}</span>
                  {sub.status === "past_due" || sub.status === "expired"
                    ? " — update your card below to resume billing."
                    : ""}
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-zinc-500">
                  Start a plan to save a card for automatic billing.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="brand-card p-6">
          <SectionHeader
            title="Update card"
            description="Enter a new card to replace the one on file. Your card details are handled securely by Stripe — we never store them."
          />
          {ready ? (
            <UpdatePaymentMethodForm publishableKey={publishableKey} />
          ) : (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              Payments are not configured yet. Please try again shortly.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
