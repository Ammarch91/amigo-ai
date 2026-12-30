"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";

export function PaymentActions({
  payment,
  compact,
}: {
  payment: { id: number; status: string; transactionId: string };
  compact?: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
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

  async function verifyPayment() {
    const confirmed = await confirm({
      title: "Verify this payment?",
      description: `Mark ${payment.transactionId} as verified paid after reviewing the uploaded evidence and confirming funds arrived.`,
      confirmLabel: "Verify paid",
    });
    if (!confirmed) return;
    await patch({ action: "verify" }, "verify");
  }

  async function refundPayment() {
    const confirmed = await confirm({
      title: "Mark this payment as refunded?",
      description: "It will no longer count as collected revenue.",
      confirmLabel: "Mark refunded",
      tone: "danger",
    });
    if (!confirmed) return;
    await patch({ action: "set_status", status: "refunded" }, "refund");
  }

  if (compact) {
    return (
      <div className="flex flex-wrap gap-2">
        {payment.status !== "paid" && (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => void verifyPayment()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {pending === "verify" && <Loader2 className="h-3 w-3 animate-spin" />}
            {pending === "verify" ? "Verifying…" : "Verify paid"}
          </button>
        )}
        {payment.status !== "failed" && payment.status !== "paid" && (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => patch({ action: "set_status", status: "failed" }, "failed")}
            className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 transition hover:bg-red-500/10 disabled:opacity-50"
          >
            {pending === "failed" ? "Saving…" : "Mark failed"}
          </button>
        )}
        {payment.status === "paid" && (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => void refundPayment()}
            className="rounded-lg border border-orange-500/30 px-3 py-1.5 text-xs text-orange-300 transition hover:bg-orange-500/10 disabled:opacity-50"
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
          className="brand-btn-primary"
        >
          {pending === "verify" && <Loader2 className="h-4 w-4 animate-spin" />}
          Verify payment
        </button>
      )}
    </div>
  );
}
