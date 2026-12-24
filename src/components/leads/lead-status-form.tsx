"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { LEAD_STATUSES } from "@/lib/leads";

export function LeadStatusForm({
  leadId,
  initialStatus,
  apiBase,
}: {
  leadId: number;
  initialStatus: string;
  apiBase: string;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [saved, setSaved] = useState(initialStatus);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending || status === saved) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(apiBase, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.status === 401 || res.status === 403) {
        window.location.href = apiBase.startsWith("/api/admin") ? "/admin/login" : "/auth/sign-in";
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update the lead status.");
      setSaved(json.data.status as string);
      setStatus(json.data.status as string);
      toast.success("Lead status updated");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not update the lead status. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label htmlFor={`lead-status-${leadId}`} className="mb-1.5 block text-xs text-zinc-400">
          Lead status
        </label>
        <select
          id={`lead-status-${leadId}`}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          disabled={pending}
          className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white focus:border-violet-500/60 focus:outline-none disabled:opacity-60"
        >
          {LEAD_STATUSES.map((value) => (
            <option key={value} value={value}>
              {value.charAt(0).toUpperCase() + value.slice(1)}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || status === saved}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {pending ? "Saving…" : "Update status"}
      </button>
    </form>
  );
}
