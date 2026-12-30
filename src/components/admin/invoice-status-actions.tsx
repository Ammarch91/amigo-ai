"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { SectionHeader } from "@/components/ui-blocks";

const STATUSES = ["draft", "sent", "awaiting_payment", "paid", "overdue", "cancelled", "refunded"];

export function InvoiceStatusActions({
  invoiceId,
  status,
  dueDate,
  paymentInstructions,
}: {
  invoiceId: number;
  status: string;
  dueDate: string;
  paymentInstructions: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [nextStatus, setNextStatus] = useState(status);
  const [due, setDue] = useState(dueDate);
  const [instructions, setInstructions] = useState(paymentInstructions);

  async function save() {
    setPending(true);
    try {
      const res = await fetch("/api/admin/invoices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: invoiceId, status: nextStatus, dueDate: due, paymentInstructions: instructions }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update invoice.");
      toast.success("Invoice updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update invoice.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="brand-card space-y-5 p-6">
      <SectionHeader title="Update invoice" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="inv-status" className="mb-1.5 block text-sm text-zinc-300">Status</label>
          <select
            id="inv-status"
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value)}
            className="brand-input"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="inv-due" className="mb-1.5 block text-sm text-zinc-300">Due date</label>
          <input
            id="inv-due"
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            className="brand-input [color-scheme:dark]"
          />
        </div>
      </div>
      <div>
        <label htmlFor="inv-instr" className="mb-1.5 block text-sm text-zinc-300">Payment instructions</label>
        <textarea
          id="inv-instr"
          rows={4}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className="brand-input"
        />
      </div>
      <button type="button" onClick={save} disabled={pending} className="brand-btn-primary">
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
      </button>
    </div>
  );
}
