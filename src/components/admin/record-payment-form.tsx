"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";

type Option = { id: number; label: string };

export function RecordPaymentForm({
  orders,
  invoices,
  defaultOrderId,
  defaultInvoiceId,
}: {
  orders: Option[];
  invoices: Option[];
  defaultOrderId?: number;
  defaultInvoiceId?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [form, setForm] = useState({
    orderId: defaultOrderId ? String(defaultOrderId) : "",
    invoiceId: defaultInvoiceId ? String(defaultInvoiceId) : "",
    amount: "",
    currency: "USD",
    paymentType: "one_time",
    paymentReference: "",
    method: "Payoneer",
    notes: "",
    paidAt: new Date().toISOString().slice(0, 10),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: form.orderId ? Number(form.orderId) : null,
          invoiceId: form.invoiceId ? Number(form.invoiceId) : null,
          amountCents: Math.round(Number(form.amount) * 100),
          currency: form.currency.toUpperCase(),
          paymentType: form.paymentType,
          paymentReference: form.paymentReference || undefined,
          method: form.method || undefined,
          notes: form.notes || undefined,
          paidAt: form.paidAt || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not record payment.");
      toast.success("Verified payment recorded");
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record payment.");
    } finally {
      setPending(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
      >
        <Plus className="h-4 w-4" /> Record verified payment
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="brand-card space-y-4 p-6">
      <h2 className="text-base font-semibold text-white">Record a verified payment</h2>
      <p className="text-xs text-zinc-500">
        Only use this after confirming the money arrived in your Payoneer account. It is recorded as verified
        revenue.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rp-order" className="mb-1.5 block text-sm text-zinc-300">Order</label>
          <select
            id="rp-order"
            value={form.orderId}
            onChange={(e) => setForm({ ...form, orderId: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          >
            <option value="">None</option>
            {orders.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rp-invoice" className="mb-1.5 block text-sm text-zinc-300">Invoice</label>
          <select
            id="rp-invoice"
            value={form.invoiceId}
            onChange={(e) => setForm({ ...form, invoiceId: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          >
            <option value="">None</option>
            {invoices.map((i) => (
              <option key={i.id} value={i.id}>{i.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rp-amount" className="mb-1.5 block text-sm text-zinc-300">Amount</label>
          <input
            id="rp-amount"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="rp-currency" className="mb-1.5 block text-sm text-zinc-300">Currency</label>
          <input
            id="rp-currency"
            value={form.currency}
            maxLength={3}
            onChange={(e) => setForm({ ...form, currency: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="rp-type" className="mb-1.5 block text-sm text-zinc-300">Payment type</label>
          <select
            id="rp-type"
            value={form.paymentType}
            onChange={(e) => setForm({ ...form, paymentType: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          >
            <option value="one_time">One-time</option>
            <option value="recurring">Recurring</option>
          </select>
        </div>
        <div>
          <label htmlFor="rp-date" className="mb-1.5 block text-sm text-zinc-300">Payment date</label>
          <input
            id="rp-date"
            type="date"
            value={form.paidAt}
            onChange={(e) => setForm({ ...form, paidAt: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="rp-ref" className="mb-1.5 block text-sm text-zinc-300">Payoneer reference</label>
          <input
            id="rp-ref"
            value={form.paymentReference}
            onChange={(e) => setForm({ ...form, paymentReference: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="rp-method" className="mb-1.5 block text-sm text-zinc-300">Method</label>
          <input
            id="rp-method"
            value={form.method}
            onChange={(e) => setForm({ ...form, method: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="rp-notes" className="mb-1.5 block text-sm text-zinc-300">Verification notes</label>
          <textarea
            id="rp-notes"
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
      </div>
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Record payment
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
