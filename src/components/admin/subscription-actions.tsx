"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export function SubscriptionActions({
  subscriptionId,
  status,
}: {
  subscriptionId: number;
  status: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  async function act(body: Record<string, unknown>, label: string) {
    setPending(label);
    try {
      const res = await fetch(`/api/admin/subscriptions/${subscriptionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Action failed.");
      toast.success(
        body.action === "generate_invoice" ? "Invoice and payment request created" : "Subscription updated",
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setPending(null);
    }
  }

  const cancelled = ["cancelled", "expired"].includes(status);

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={pending !== null || cancelled}
        onClick={() => act({ action: "generate_invoice" }, "invoice")}
        className="rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
      >
        {pending === "invoice" ? "Generating…" : "Generate next invoice"}
      </button>
      {status === "active" && (
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => act({ action: "set_status", status: "past_due" }, "past_due")}
          className="rounded-lg border border-orange-500/30 px-3 py-1.5 text-xs text-orange-300 disabled:opacity-40"
        >
          Mark past due
        </button>
      )}
      {status === "past_due" && (
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => act({ action: "set_status", status: "active" }, "active")}
          className="rounded-lg border border-emerald-500/30 px-3 py-1.5 text-xs text-emerald-300 disabled:opacity-40"
        >
          Reactivate
        </button>
      )}
      {!cancelled && (
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => {
            if (confirm("Cancel this recurring schedule?")) act({ action: "cancel" }, "cancel");
          }}
          className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 disabled:opacity-40"
        >
          Cancel
        </button>
      )}
    </div>
  );
}
