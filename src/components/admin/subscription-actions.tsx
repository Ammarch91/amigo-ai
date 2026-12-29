"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function SubscriptionActions({
  subscriptionId,
  status,
  stripeManaged = false,
}: {
  subscriptionId: number;
  status: string;
  stripeManaged?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [days, setDays] = useState(14);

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
      const messages: Record<string, string> = {
        generate_invoice: "Invoice and payment request created",
        end_trial: "Trial ended",
        extend_trial: "Trial extended",
        cancel: "Subscription updated",
      };
      toast.success(messages[String(body.action)] ?? "Subscription updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setPending(null);
    }
  }

  const cancelled = ["cancelled", "expired"].includes(status);

  if (stripeManaged) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {status === "trialing" && (
          <>
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => {
                if (confirm("End the trial now and charge the saved card immediately?"))
                  act({ action: "end_trial" }, "end_trial");
              }}
              className="rounded-lg border border-orange-500/30 px-3 py-1.5 text-xs text-orange-300 disabled:opacity-40"
            >
              {pending === "end_trial" ? "Ending…" : "End trial now"}
            </button>
            <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 pl-2">
              <input
                type="number"
                min={1}
                max={365}
                value={days}
                onChange={(e) => setDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))}
                className="w-14 bg-transparent py-1.5 text-xs text-white outline-none"
                aria-label="Days to extend"
              />
              <button
                type="button"
                disabled={pending !== null}
                onClick={() => act({ action: "extend_trial", days }, "extend_trial")}
                className="rounded-r-lg px-2.5 py-1.5 text-xs text-emerald-300 disabled:opacity-40"
              >
                {pending === "extend_trial" ? "Extending…" : "Extend trial"}
              </button>
            </span>
          </>
        )}
        {!cancelled && (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => {
              if (confirm("Cancel this plan at the end of the current period?"))
                act({ action: "cancel" }, "cancel");
            }}
            className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 disabled:opacity-40"
          >
            {pending === "cancel" ? "Cancelling…" : "Cancel plan"}
          </button>
        )}
        {cancelled && <span className="text-xs text-zinc-500">No actions</span>}
      </div>
    );
  }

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
