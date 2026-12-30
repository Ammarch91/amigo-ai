"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export function AccountManagerForm({
  userId,
  manager,
}: {
  userId: string;
  manager: {
    accountManagerName: string;
    accountManagerEmail: string;
    accountManagerPhone: string;
    accountManagerNote: string;
  };
}) {
  const router = useRouter();
  const [form, setForm] = useState(manager);
  const [pending, setPending] = useState(false);

  async function save() {
    setPending(true);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...form }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save account manager.");
      toast.success("Account manager updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save account manager.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="brand-card space-y-4 p-6">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Dedicated account manager
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Shown to this customer on Scale plans in their dashboard.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="am-name" className="mb-1.5 block text-sm text-zinc-300">Name</label>
          <input
            id="am-name"
            value={form.accountManagerName}
            onChange={(e) => setForm({ ...form, accountManagerName: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="am-email" className="mb-1.5 block text-sm text-zinc-300">Email</label>
          <input
            id="am-email"
            type="email"
            value={form.accountManagerEmail}
            onChange={(e) => setForm({ ...form, accountManagerEmail: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="am-phone" className="mb-1.5 block text-sm text-zinc-300">Phone</label>
          <input
            id="am-phone"
            value={form.accountManagerPhone}
            onChange={(e) => setForm({ ...form, accountManagerPhone: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="am-note" className="mb-1.5 block text-sm text-zinc-300">
            Intro / availability note
          </label>
          <textarea
            id="am-note"
            rows={3}
            value={form.accountManagerNote}
            onChange={(e) => setForm({ ...form, accountManagerNote: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white"
          />
        </div>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={save}
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save account manager
      </button>
    </div>
  );
}
