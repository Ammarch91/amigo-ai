"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Mail } from "lucide-react";

export function EmailReportButton({ month }: { month: string }) {
  const [pending, setPending] = useState(false);

  async function sendReport() {
    setPending(true);
    try {
      const res = await fetch("/api/account/analytics/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not send the report.");
      const data = json.data as { delivered: boolean; detail: string };
      if (data.delivered) {
        toast.success("Monthly report emailed to your account address.");
      } else {
        toast.info(data.detail || "Email delivery isn't configured, so the report wasn't sent.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send the report.");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void sendReport()}
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2 text-sm text-zinc-200 transition hover:border-emerald-500/40 hover:text-white disabled:opacity-60"
    >
      {pending ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Mail className="h-4 w-4" aria-hidden="true" />
      )}
      Email report
    </button>
  );
}
