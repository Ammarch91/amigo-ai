import { CreditCard } from "lucide-react";
import { PageHeader, SectionHeader } from "@/components/ui-blocks";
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
        eyebrow="Billing"
        title="Payment method"
        icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
        description="Manage the card used for your subscription. If a payment failed, update your card here to keep your plan active."
      />

      <div className="space-y-6">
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
