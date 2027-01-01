"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { SectionHeader } from "@/components/ui-blocks";

const STATUSES = ["open", "in_progress", "waiting_for_customer", "resolved", "closed"] as const;

export function TicketReplyForm({ ticketId, status }: { ticketId: number; status: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [pending, setPending] = useState(false);
  const [statusValue, setStatusValue] = useState(status);
  const [statusPending, setStatusPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (body.trim().length < 2) return;
    setPending(true);
    try {
      const res = await fetch(`/api/admin/tickets/${ticketId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: internal ? "internal_note" : "reply", body }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not send reply.");
      toast.success(internal ? "Internal note added" : "Reply sent");
      setBody("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send reply.");
    } finally {
      setPending(false);
    }
  }

  async function updateStatus(next: string) {
    setStatusValue(next);
    setStatusPending(true);
    try {
      const res = await fetch(`/api/admin/tickets/${ticketId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_status", status: next }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update status.");
      toast.success("Status updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update status.");
    } finally {
      setStatusPending(false);
    }
  }

  return (
    <div className="brand-card p-6">
      <SectionHeader
        title="Respond"
        action={
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <span className="text-xs text-zinc-500">Status</span>
            <select
              value={statusValue}
              onChange={(e) => updateStatus(e.target.value)}
              disabled={statusPending}
              className="brand-input w-auto py-1.5 pl-3 pr-9 text-xs capitalize"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
              ))}
            </select>
          </label>
        }
      />

      <form onSubmit={submit} className="mt-2 space-y-3">
        <textarea
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={internal ? "Internal note (not visible to the customer)…" : "Write a reply to the customer…"}
          className="brand-input"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2.5 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={internal}
              onChange={(e) => setInternal(e.target.checked)}
              className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-emerald-500"
            />
            Internal note only
          </label>
          <button
            type="submit"
            disabled={pending || body.trim().length < 2}
            className="brand-btn-primary"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {internal ? "Add note" : "Send reply"}
          </button>
        </div>
      </form>
    </div>
  );
}
