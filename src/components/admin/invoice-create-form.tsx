"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";

type Option = { id: string; label: string };

export function InvoiceCreateForm({
  customers,
  orders,
}: {
  customers: Option[];
  orders: Option[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    userId: "",
    orderId: "",
    billingName: "",
    billingEmail: "",
    billingAddress: "",
    currency: "USD",
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    paymentInstructions: "",
    notes: "",
    items: [{ description: "", quantity: 1, unitPrice: "" }],
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/admin/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: form.userId || null,
          orderId: form.orderId ? Number(form.orderId) : null,
          status: "awaiting_payment",
          currency: form.currency.toUpperCase(),
          billingName: form.billingName,
          billingEmail: form.billingEmail,
          billingAddress: form.billingAddress,
          issueDate: form.issueDate,
          dueDate: form.dueDate,
          paymentInstructions: form.paymentInstructions,
          notes: form.notes,
          items: form.items.map((item) => ({
            description: item.description,
            quantity: Number(item.quantity) || 1,
            unitPriceCents: Math.round(Number(item.unitPrice) * 100),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not create invoice.");
      toast.success(`Invoice ${json.data.invoiceNumber} created`);
      setOpen(false);
      router.push(`/admin/invoices/${json.data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create invoice.");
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
        <Plus className="h-4 w-4" /> New invoice
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="brand-card space-y-5 p-6">
      <h2 className="text-base font-semibold text-white">Create an invoice</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="inv-customer" className="mb-1.5 block text-sm text-zinc-300">Customer account</label>
          <select
            id="inv-customer"
            value={form.userId}
            onChange={(e) => {
              const c = customers.find((c) => c.id === e.target.value);
              setForm({ ...form, userId: e.target.value, billingName: c?.label ?? form.billingName });
            }}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          >
            <option value="">None</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="inv-order" className="mb-1.5 block text-sm text-zinc-300">Order</label>
          <select
            id="inv-order"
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
          <label htmlFor="inv-name" className="mb-1.5 block text-sm text-zinc-300">Billing name</label>
          <input id="inv-name" value={form.billingName} onChange={(e) => setForm({ ...form, billingName: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div>
          <label htmlFor="inv-email" className="mb-1.5 block text-sm text-zinc-300">Billing email</label>
          <input id="inv-email" type="email" value={form.billingEmail} onChange={(e) => setForm({ ...form, billingEmail: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div>
          <label htmlFor="inv-currency" className="mb-1.5 block text-sm text-zinc-300">Currency</label>
          <input id="inv-currency" maxLength={3} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div>
          <label htmlFor="inv-address" className="mb-1.5 block text-sm text-zinc-300">Billing address</label>
          <input id="inv-address" value={form.billingAddress} onChange={(e) => setForm({ ...form, billingAddress: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div>
          <label htmlFor="inv-issue" className="mb-1.5 block text-sm text-zinc-300">Issue date</label>
          <input id="inv-issue" type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div>
          <label htmlFor="inv-due" className="mb-1.5 block text-sm text-zinc-300">Due date</label>
          <input id="inv-due" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm text-zinc-300">Line items</p>
        <div className="space-y-2">
          {form.items.map((item, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1fr_80px_120px_36px]">
              <input
                placeholder="Description"
                value={item.description}
                onChange={(e) => {
                  const items = [...form.items];
                  items[index] = { ...items[index]!, description: e.target.value };
                  setForm({ ...form, items });
                }}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white"
              />
              <input
                type="number"
                min="1"
                value={item.quantity}
                onChange={(e) => {
                  const items = [...form.items];
                  items[index] = { ...items[index]!, quantity: Number(e.target.value) };
                  setForm({ ...form, items });
                }}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Unit price"
                value={item.unitPrice}
                onChange={(e) => {
                  const items = [...form.items];
                  items[index] = { ...items[index]!, unitPrice: e.target.value };
                  setForm({ ...form, items });
                }}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white"
              />
              <button
                type="button"
                aria-label="Remove line item"
                onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== index) })}
                className="flex h-9 items-center justify-center rounded-xl border border-white/10 text-zinc-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setForm({ ...form, items: [...form.items, { description: "", quantity: 1, unitPrice: "" }] })}
          className="mt-3 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white"
        >
          Add line item
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="inv-pay" className="mb-1.5 block text-sm text-zinc-300">Payment instructions</label>
          <textarea id="inv-pay" rows={3} value={form.paymentInstructions} onChange={(e) => setForm({ ...form, paymentInstructions: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div>
          <label htmlFor="inv-notes" className="mb-1.5 block text-sm text-zinc-300">Notes</label>
          <textarea id="inv-notes" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Create invoice
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white">
          Cancel
        </button>
      </div>
    </form>
  );
}
