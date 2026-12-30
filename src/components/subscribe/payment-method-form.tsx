"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import { CardElement, Elements, useElements, useStripe } from "@stripe/react-stripe-js";
import { Loader2, Lock } from "lucide-react";

const CARD_STYLE = {
  base: {
    color: "#e4e4e7",
    fontSize: "15px",
    "::placeholder": { color: "#71717a" },
  },
  invalid: { color: "#f87171" },
};

function Inner({
  packageId,
  billingInterval,
  planName,
  templateId,
}: {
  packageId: number;
  billingInterval: "month" | "year";
  planName: string;
  templateId?: string | null;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    const card = elements.getElement(CardElement);
    if (!card) return;

    setSubmitting(true);
    setError(null);
    try {
      const { error: pmError, paymentMethod } = await stripe.createPaymentMethod({
        type: "card",
        card,
      });
      if (pmError || !paymentMethod) {
        setError(pmError?.message ?? "Could not read your card details.");
        return;
      }

      const res = await fetch("/api/account/plan/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId, billingInterval, paymentMethodId: paymentMethod.id }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (json?.data?.planUrl) {
          router.push(json.data.planUrl);
          return;
        }
        setError(json.error ?? "We couldn't start your subscription. Please try again.");
        return;
      }
      router.push(
        templateId ? `/start?template=${encodeURIComponent(templateId)}` : "/dashboard",
      );
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-sm text-zinc-300">Card details</label>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3.5">
          <CardElement options={{ style: CARD_STYLE }} />
        </div>
      </div>

      {error ? (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!stripe || submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/30 transition hover:opacity-95 disabled:opacity-50"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Starting your trial…
          </>
        ) : (
          <>
            <Lock className="h-4 w-4" aria-hidden="true" /> Save card &amp; start {planName} trial
          </>
        )}
      </button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-zinc-500">
        <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Card details are handled by Stripe. We
        never see or store your card number.
      </p>
    </form>
  );
}

export function PaymentMethodForm({
  packageId,
  billingInterval,
  planName,
  publishableKey,
  templateId = null,
}: {
  packageId: number;
  billingInterval: "month" | "year";
  planName: string;
  publishableKey: string;
  templateId?: string | null;
}) {
  const stripePromise = useMemo(() => loadStripe(publishableKey), [publishableKey]);
  return (
    <Elements stripe={stripePromise}>
      <Inner
        packageId={packageId}
        billingInterval={billingInterval}
        planName={planName}
        templateId={templateId}
      />
    </Elements>
  );
}
