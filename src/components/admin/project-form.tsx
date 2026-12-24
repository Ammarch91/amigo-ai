"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";

const STATUSES = ["not_started", "planning", "in_progress", "waiting_for_client", "testing", "completed", "on_hold"];

export function ProjectForm({
  customers,
  services,
  orders = [],
  defaultOrderId,
}: {
  customers: { id: string; label: string }[];
  services: { id: number; label: string }[];
  orders?: { id: number; label: string; customerId: string | null }[];
  defaultOrderId?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    customerId: "",
    serviceId: "",
    orderId: defaultOrderId ? String(defaultOrderId) : "",
    status: "not_started",
    progress: "0",
    deadline: "",
    internalNotes: "",
  });

  const customerOrders = orders.filter(
    (o) => !form.customerId || o.customerId === form.customerId,
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          serviceId: form.serviceId ? Number(form.serviceId) : null,
          progress: Number(form.progress),
          deadline: form.deadline || null,
          orderId: form.orderId ? Number(form.orderId) : defaultOrderId ?? null,
        }),
      });
      const json = await res.json();
      if (res.status === 401 || res.status === 403) {
        window.location.href = "/admin/login";
        return;
      }
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not create project.");
      toast.success("Project created");
      setOpen(false);
      router.push(`/admin/projects/${json.data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create project.");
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
        <Plus className="h-4 w-4" /> New project
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="brand-card space-y-4 p-6">
      <h2 className="text-base font-semibold text-white">Create a project</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="p-title" className="mb-1.5 block text-sm text-zinc-300">Title</label>
          <input id="p-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div>
          <label htmlFor="p-cust" className="mb-1.5 block text-sm text-zinc-300">Customer</label>
          <select id="p-cust" required value={form.customerId} onChange={(e) => {
            const customerId = e.target.value;
            const stillValid = orders.some((o) => o.id === Number(form.orderId) && (!customerId || o.customerId === customerId));
            setForm({ ...form, customerId, orderId: stillValid ? form.orderId : "" });
          }} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white">
            <option value="">Select customer</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="p-service" className="mb-1.5 block text-sm text-zinc-300">Service</label>
          <select id="p-service" value={form.serviceId} onChange={(e) => setForm({ ...form, serviceId: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white">
            <option value="">None</option>
            {services.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="p-order" className="mb-1.5 block text-sm text-zinc-300">Order (optional)</label>
          <select id="p-order" value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white">
            <option value="">No order linked</option>
            {customerOrders.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
          {customerOrders.length === 0 && (
            <p className="mt-1.5 text-xs text-zinc-500">No orders found for this customer.</p>
          )}
        </div>
        <div>
          <label htmlFor="p-status" className="mb-1.5 block text-sm text-zinc-300">Status</label>
          <select id="p-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white">
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="p-deadline" className="mb-1.5 block text-sm text-zinc-300">Deadline</label>
          <input id="p-deadline" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="p-desc" className="mb-1.5 block text-sm text-zinc-300">Description (visible to customer)</label>
          <textarea id="p-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="p-notes" className="mb-1.5 block text-sm text-zinc-300">Internal notes (private)</label>
          <textarea id="p-notes" rows={2} value={form.internalNotes} onChange={(e) => setForm({ ...form, internalNotes: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Create project
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white">Cancel</button>
      </div>
    </form>
  );
}
