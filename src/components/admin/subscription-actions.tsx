"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";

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
  const confirm = useConfirm();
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

  async function endTrial() {
    const confirmed = await confirm({
      title: "End the trial now?",
      description: "The saved card will be charged immediately and the trial will end.",
      confirmLabel: "End trial and charge",
      cancelLabel: "Keep trial running",
      tone: "danger",
    });
    if (!confirmed) return;
    await act({ action: "end_trial" }, "end_trial");
  }

  async function cancelAtPeriodEnd() {
    const confirmed = await confirm({
      title: "Cancel this plan?",
      description: "The plan will be cancelled at the end of the current billing period.",
      confirmLabel: "Cancel plan",
      cancelLabel: "Keep plan",
      tone: "danger",
    });
    if (!confirmed) return;
    await act({ action: "cancel" }, "cancel");
  }

  async function cancelSchedule() {
    const confirmed = await confirm({
      title: "Cancel this recurring schedule?",
      description: "Future recurring billing for this subscription will stop.",
      confirmLabel: "Cancel schedule",
      cancelLabel: "Keep schedule",
      tone: "danger",
    });
    if (!confirmed) return;
    await act({ action: "cancel" }, "cancel");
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
              onClick={() => void endTrial()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/30 px-3 py-1.5 text-xs text-orange-300 transition hover:bg-orange-500/10 disabled:opacity-40"
            >
              {pending === "end_trial" && <Loader2 className="h-3 w-3 animate-spin" />}
              {pending === "end_trial" ? "Ending…" : "End trial now"}
            </button>
            <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 pl-2 transition focus-within:border-violet-500/50">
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
                className="inline-flex items-center gap-1.5 rounded-r-lg px-2.5 py-1.5 text-xs text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-40"
              >
                {pending === "extend_trial" && <Loader2 className="h-3 w-3 animate-spin" />}
                {pending === "extend_trial" ? "Extending…" : "Extend trial"}
              </button>
            </span>
          </>
        )}
        {!cancelled && (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => void cancelAtPeriodEnd()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 transition hover:bg-red-500/10 disabled:opacity-40"
          >
            {pending === "cancel" && <Loader2 className="h-3 w-3 animate-spin" />}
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
        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
      >
        {pending === "invoice" && <Loader2 className="h-3 w-3 animate-spin" />}
        {pending === "invoice" ? "Generating…" : "Generate next invoice"}
      </button>
      {status === "active" && (
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => act({ action: "set_status", status: "past_due" }, "past_due")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/30 px-3 py-1.5 text-xs text-orange-300 transition hover:bg-orange-500/10 disabled:opacity-40"
        >
          {pending === "past_due" && <Loader2 className="h-3 w-3 animate-spin" />}
          Mark past due
        </button>
      )}
      {status === "past_due" && (
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => act({ action: "set_status", status: "active" }, "active")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 px-3 py-1.5 text-xs text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-40"
        >
          {pending === "active" && <Loader2 className="h-3 w-3 animate-spin" />}
          Reactivate
        </button>
      )}
      {!cancelled && (
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => void cancelSchedule()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 transition hover:bg-red-500/10 disabled:opacity-40"
        >
          {pending === "cancel" && <Loader2 className="h-3 w-3 animate-spin" />}
          Cancel
        </button>
      )}
    </div>
  );
}
