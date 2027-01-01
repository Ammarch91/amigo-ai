"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CircleStop, Loader2, Pause, Play, Send } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";

type Action = "pause" | "resume" | "stop" | "run_now";

const outcomeMessages: Record<string, string> = {
  sent: "Follow-up sent",
  simulated: "Follow-up logged (no email provider connected)",
  deferred: "Deferred — daily send limit reached",
  failed: "Delivery failed — it will be retried",
  stopped: "Sequence stopped",
  completed: "Sequence completed",
  skipped: "Nothing to send right now",
};

export function RescueActions({
  enrollmentId,
  status,
  compact = false,
}: {
  enrollmentId: number;
  status: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  const finished = status === "stopped" || status === "completed";

  async function run(action: Action) {
    if (busy) return;
    if (action === "stop") {
      const ok = await confirm({
        title: "Stop this follow-up sequence?",
        description: "The lead won't receive any more Lead Rescue emails from this sequence.",
        confirmLabel: "Stop sequence",
        tone: "danger",
      });
      if (!ok) return;
    }
    setBusy(action);
    setError(null);
    try {
      const res = await fetch(`/api/account/lead-rescue/${enrollmentId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.status === 401 || res.status === 403) {
        router.push("/auth/sign-in");
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update the sequence.");
      const outcome = json.data?.outcome as string | undefined;
      if (action === "run_now" && outcome) {
        const message = outcomeMessages[outcome] ?? "Follow-up processed";
        if (outcome === "simulated" || outcome === "failed") toast.message(message);
        else toast.success(message);
      } else if (action === "pause") {
        toast.success("Sequence paused");
      } else if (action === "resume") {
        toast.success("Sequence resumed");
      } else if (action === "stop") {
        toast.success("Sequence stopped");
      }
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not update the sequence.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  if (finished) {
    return null;
  }

  const size = compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-xs";
  const icon = compact ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => run("run_now")}
          disabled={busy !== null}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 font-medium text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-60 ${size}`}
        >
          {busy === "run_now" ? (
            <Loader2 className={`${icon} animate-spin`} />
          ) : (
            <Send className={icon} aria-hidden="true" />
          )}
          Send now
        </button>
        {status === "paused" ? (
          <button
            type="button"
            onClick={() => run("resume")}
            disabled={busy !== null}
            className={`inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 font-medium text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-60 ${size}`}
          >
            {busy === "resume" ? (
              <Loader2 className={`${icon} animate-spin`} />
            ) : (
              <Play className={icon} aria-hidden="true" />
            )}
            Resume
          </button>
        ) : (
          <button
            type="button"
            onClick={() => run("pause")}
            disabled={busy !== null}
            className={`inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] font-medium text-zinc-300 transition hover:border-emerald-500/30 hover:text-white disabled:opacity-60 ${size}`}
          >
            {busy === "pause" ? (
              <Loader2 className={`${icon} animate-spin`} />
            ) : (
              <Pause className={icon} aria-hidden="true" />
            )}
            Pause
          </button>
        )}
        <button
          type="button"
          onClick={() => run("stop")}
          disabled={busy !== null}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] font-medium text-zinc-400 transition hover:border-red-500/30 hover:text-red-300 disabled:opacity-60 ${size}`}
        >
          {busy === "stop" ? (
            <Loader2 className={`${icon} animate-spin`} />
          ) : (
            <CircleStop className={icon} aria-hidden="true" />
          )}
          Stop
        </button>
      </div>
      {error && (
        <p className="text-[11px] text-red-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
