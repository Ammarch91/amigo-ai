import { PageHeader } from "@/components/ui-blocks";
import { getSession } from "@/lib/session";
import { getUserPlan } from "@/lib/plans";
import { stripeConfigured } from "@/lib/stripe";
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
        title="Payment method"
        description="Manage the card used for your subscription. If a payment failed, update your card here to keep your plan active."
      />

      <div className="mt-6 space-y-6">
        <div className="brand-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Current card
          </h2>
          <p className="mt-3 text-sm text-white">
            {sub?.paymentMethodLast4
              ? `${(sub.paymentMethodBrand ?? "Card").replace(/^./, (c) => c.toUpperCase())} •••• ${sub.paymentMethodLast4}`
              : "No saved card yet."}
          </p>
          {sub?.stripeSubscriptionId ? (
            <p className="mt-1 text-xs text-zinc-500">
              Subscription status: <span className="capitalize">{sub.status}</span>
              {sub.status === "past_due" || sub.status === "expired"
                ? " — update your card below to resume billing."
                : ""}
            </p>
          ) : (
            <p className="mt-1 text-xs text-zinc-500">
              Start a plan to save a card for automatic billing.
            </p>
          )}
        </div>

        <div className="brand-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Update card
          </h2>
          <p className="mt-1 mb-4 text-xs text-zinc-500">
            Enter a new card to replace the one on file. Your card details are handled securely by
            Stripe — we never store them.
          </p>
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
