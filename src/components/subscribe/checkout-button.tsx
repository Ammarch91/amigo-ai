"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";

export function CheckoutButton({
  packageId,
  billingInterval,
  planName,
}: {
  packageId: number;
  billingInterval: "month" | "year";
  planName: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/account/plan/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId, billingInterval }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (json.planUrl) {
          router.push(json.planUrl);
          return;
        }
        throw new Error(json.error ?? "Could not start checkout.");
      }
      window.location.assign(json.data.url as string);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout.");
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void start()}
        disabled={pending}
        className="brand-glow inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 font-medium text-white transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        )}
        {pending ? "Redirecting to secure payment…" : `Continue to payment for ${planName}`}
      </button>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {error}
        </p>
      ) : null}
      <p className="mt-3 text-center text-xs text-zinc-500">
        You&apos;ll enter your card on Stripe&apos;s secure checkout. Cancel anytime before the
        trial ends and you won&apos;t be charged.
      </p>
    </div>
  );
}
