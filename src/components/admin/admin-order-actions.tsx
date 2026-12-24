"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

type Props = {
  order: {
    id: number;
    status: string;
    currency: string;
    setupAmountCents: number;
    confirmedAmountCents: number | null;
    internalNotes: string | null;
    hasUser: boolean;
    hasRecurring: boolean;
  };
};

const STATUSES = [
  "new",
  "under_review",
  "awaiting_payment",
  "paid",
  "in_progress",
  "waiting_for_client",
  "completed",
  "cancelled",
  "refunded",
];

export function AdminOrderActions({ order }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [status, setStatus] = useState(order.status);
  const [confirmed, setConfirmed] = useState(
    ((order.confirmedAmountCents ?? order.setupAmountCents) / 100).toFixed(2),
  );
  const [internalNotes, setInternalNotes] = useState(order.internalNotes ?? "");
  const [dueDays, setDueDays] = useState("7");

  async function call(action: string, payload: Record<string, unknown>, label: string) {
    setPending(label);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Action failed.");
      toast.success("Done");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="brand-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Order status</h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={pending !== null || status === order.status}
            onClick={() => call("set_status", { status }, "status")}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {pending === "status" && <Loader2 className="h-4 w-4 animate-spin" />}
            Update status
          </button>
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => call("approve", {}, "approve")}
            className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white disabled:opacity-50"
          >
            Approve for scoping
          </button>
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => {
              if (confirm("Cancel this order? This cannot be undone.")) call("cancel", {}, "cancel");
            }}
            className="rounded-xl border border-red-500/30 px-4 py-2.5 text-sm text-red-300 disabled:opacity-50"
          >
            Cancel order
          </button>
        </div>
      </div>

      <div className="brand-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Confirm final price</h2>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="confirmed" className="mb-1.5 block text-sm text-zinc-300">
              Amount ({order.currency})
            </label>
            <input
              id="confirmed"
              type="number"
              min="0"
              step="0.01"
              value={confirmed}
              onChange={(e) => setConfirmed(e.target.value)}
              className="w-44 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>
          <button
            type="button"
            disabled={pending !== null}
            onClick={() =>
              call("confirm_price", { confirmedAmountCents: Math.round(Number(confirmed) * 100) }, "price")
            }
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {pending === "price" && <Loader2 className="h-4 w-4 animate-spin" />}
            Save confirmed price
          </button>
        </div>
      </div>

      <div className="brand-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Payment and delivery</h2>
        <p className="mt-2 text-xs text-zinc-500">
          Payments are collected manually through Payoneer. The customer can upload a receipt in
          their dashboard. Nothing is marked paid until you review the evidence and verify the funds.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="dueDays" className="mb-1.5 block text-sm text-zinc-300">
              Invoice due in (days)
            </label>
            <input
              id="dueDays"
              type="number"
              min="1"
              max="120"
              value={dueDays}
              onChange={(e) => setDueDays(e.target.value)}
              className="w-32 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => call("issue_invoice", { dueDays: Number(dueDays) }, "invoice")}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {pending === "invoice" && <Loader2 className="h-4 w-4 animate-spin" />}
            Issue invoice + payment request
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          {order.hasUser && (
            <button
              type="button"
              disabled={pending !== null || order.status !== "paid"}
              onClick={() => call("create_project", {}, "project")}
              title={
                order.status === "paid"
                  ? undefined
                  : "Verify the payment before creating the project."
              }
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white disabled:opacity-40"
            >
              {pending === "project" ? "Creating…" : "Create project"}
            </button>
          )}
          {order.hasUser && order.status !== "paid" && (
            <p className="w-full text-xs text-zinc-500">
              The project can be created after the customer&apos;s payment is verified.
            </p>
          )}
          {order.hasUser && order.hasRecurring && (
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => call("create_subscription", {}, "subscription")}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white disabled:opacity-50"
            >
              {pending === "subscription" ? "Creating…" : "Create recurring schedule"}
            </button>
          )}
        </div>
      </div>

      <div className="brand-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Internal notes (private)</h2>
        <textarea
          rows={4}
          value={internalNotes}
          onChange={(e) => setInternalNotes(e.target.value)}
          className="mt-3 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none focus:border-violet-500"
        />
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => call("internal_note", { internalNotes }, "note")}
          className="mt-3 inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white disabled:opacity-50"
        >
          {pending === "note" && <Loader2 className="h-4 w-4 animate-spin" />}
          Save internal note
        </button>
      </div>
    </div>
  );
}
