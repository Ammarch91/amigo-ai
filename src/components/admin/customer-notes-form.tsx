"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { SectionHeader } from "@/components/ui-blocks";

export function CustomerNotesForm({
  userId,
  profile,
}: {
  userId: string;
  profile: {
    businessName: string;
    country: string;
    websiteUrl: string;
    phone: string;
    internalNotes: string;
    accountStatus: string;
  };
}) {
  const router = useRouter();
  const [form, setForm] = useState(profile);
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
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save customer.");
      toast.success("Customer updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save customer.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="brand-card space-y-5 p-6">
      <SectionHeader title="Customer details & notes" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-business" className="mb-1.5 block text-sm text-zinc-300">Business name</label>
          <input id="c-business" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="brand-input" />
        </div>
        <div>
          <label htmlFor="c-country" className="mb-1.5 block text-sm text-zinc-300">Country</label>
          <input id="c-country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="brand-input" />
        </div>
        <div>
          <label htmlFor="c-web" className="mb-1.5 block text-sm text-zinc-300">Website</label>
          <input id="c-web" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} className="brand-input" />
        </div>
        <div>
          <label htmlFor="c-phone" className="mb-1.5 block text-sm text-zinc-300">Phone</label>
          <input id="c-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="brand-input" />
        </div>
        <div>
          <label htmlFor="c-status" className="mb-1.5 block text-sm text-zinc-300">Account status</label>
          <select id="c-status" value={form.accountStatus} onChange={(e) => setForm({ ...form, accountStatus: e.target.value })} className="brand-input">
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="c-notes" className="mb-1.5 block text-sm text-zinc-300">Private internal notes</label>
          <textarea id="c-notes" rows={4} value={form.internalNotes} onChange={(e) => setForm({ ...form, internalNotes: e.target.value })} className="brand-input" />
        </div>
      </div>
      <button type="button" disabled={pending} onClick={save} className="brand-btn-primary">
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save customer
      </button>
    </div>
  );
}
