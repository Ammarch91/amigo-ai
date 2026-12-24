"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export function PaymentActions({
  payment,
  compact,
}: {
  payment: { id: number; status: string; transactionId: string };
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  async function patch(payload: Record<string, unknown>, label: string) {
    setPending(label);
    try {
      const res = await fetch(`/api/admin/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Update failed.");
      toast.success("Payment updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setPending(null);
    }
  }

  if (compact) {
    return (
      <div className="flex flex-wrap gap-2">
        {payment.status !== "paid" && (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => {
              if (confirm(`Mark ${payment.transactionId} as verified paid after reviewing the uploaded evidence and confirming funds arrived?`)) {
                patch({ action: "verify" }, "verify");
              }
            }}
            className="rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            {pending === "verify" ? "Verifying…" : "Verify paid"}
          </button>
        )}
        {payment.status !== "failed" && payment.status !== "paid" && (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => patch({ action: "set_status", status: "failed" }, "failed")}
            className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 disabled:opacity-50"
          >
            Mark failed
          </button>
        )}
        {payment.status === "paid" && (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => {
              if (confirm("Mark this payment as refunded? It will no longer count as collected revenue.")) {
                patch({ action: "set_status", status: "refunded" }, "refund");
              }
            }}
            className="rounded-lg border border-orange-500/30 px-3 py-1.5 text-xs text-orange-300 disabled:opacity-50"
          >
            {pending === "refund" ? "Saving…" : "Mark refunded"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {payment.status !== "paid" && (
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => patch({ action: "verify" }, "verify")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending === "verify" && <Loader2 className="h-4 w-4 animate-spin" />}
          Verify payment in Payoneer
        </button>
      )}
    </div>
  );
}
