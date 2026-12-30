"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { SectionHeader } from "@/components/ui-blocks";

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
    <div className="brand-card space-y-5 p-6">
      <SectionHeader
        title="Dedicated account manager"
        description="Shown to this customer on Scale plans in their dashboard."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="am-name" className="mb-1.5 block text-sm text-zinc-300">Name</label>
          <input
            id="am-name"
            value={form.accountManagerName}
            onChange={(e) => setForm({ ...form, accountManagerName: e.target.value })}
            className="brand-input"
          />
        </div>
        <div>
          <label htmlFor="am-email" className="mb-1.5 block text-sm text-zinc-300">Email</label>
          <input
            id="am-email"
            type="email"
            value={form.accountManagerEmail}
            onChange={(e) => setForm({ ...form, accountManagerEmail: e.target.value })}
            className="brand-input"
          />
        </div>
        <div>
          <label htmlFor="am-phone" className="mb-1.5 block text-sm text-zinc-300">Phone</label>
          <input
            id="am-phone"
            value={form.accountManagerPhone}
            onChange={(e) => setForm({ ...form, accountManagerPhone: e.target.value })}
            className="brand-input"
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
            className="brand-input"
          />
        </div>
      </div>
      <button type="button" disabled={pending} onClick={save} className="brand-btn-primary">
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save account manager
      </button>
    </div>
  );
}
