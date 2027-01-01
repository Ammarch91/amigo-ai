"use client";

import Link from "next/link";
import { MailCheck, MailX, PauseCircle } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { RescueActions } from "./rescue-actions";

export type RescueRow = {
  id: number;
  leadId: number;
  leadName: string;
  leadEmail: string;
  projectTitle: string;
  agentName: string | null;
  status: string;
  stopReason: string;
  stepIndex: number;
  stepCount: number;
  nextSendAt: string | null;
  lastSentAt: string | null;
  sentCount: number;
  simulatedCount: number;
};

const stopReasonLabels: Record<string, string> = {
  booked: "Booked a call",
  replied: "Replied",
  converted: "Converted",
  unsubscribed: "Unsubscribed",
  status_changed: "Status changed",
  manual: "Stopped manually",
  suppressed: "Suppressed",
  plan_inactive: "Plan changed",
  delivery_failed: "Delivery failed",
  sequence_finished: "Sequence finished",
  campaign_missing: "Campaign removed",
  lead_missing: "Lead removed",
  owner_missing: "Owner missing",
  deferred: "Deferred",
};

function StatusPill({ status, stopReason }: { status: string; stopReason: string }) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
        <MailCheck className="h-3 w-3" aria-hidden="true" /> Active
      </span>
    );
  }
  if (status === "paused") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
        <PauseCircle className="h-3 w-3" aria-hidden="true" /> Paused
      </span>
    );
  }
  if (status === "completed") {
    return (
      <span className="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-300">
        Completed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-xs font-medium text-zinc-400">
      <MailX className="h-3 w-3" aria-hidden="true" />
      {stopReasonLabels[stopReason] ?? "Stopped"}
    </span>
  );
}

export function RescueTable({ rows }: { rows: RescueRow[] }) {
  return (
    <div className="brand-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
            <tr>
              <th className="px-5 py-3.5 font-medium">Lead</th>
              <th className="px-5 py-3.5 font-medium">Assistant</th>
              <th className="px-5 py-3.5 font-medium">Progress</th>
              <th className="px-5 py-3.5 font-medium">Next email</th>
              <th className="px-5 py-3.5 font-medium">Status</th>
              <th className="px-5 py-3.5 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {rows.map((row) => (
              <tr key={row.id} className="transition hover:bg-white/[0.025]">
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-semibold text-emerald-200">
                      {row.leadName.trim().slice(0, 1).toUpperCase() || "?"}
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/leads/${row.leadId}`}
                        className="font-medium text-white transition hover:text-emerald-200"
                      >
                        {row.leadName}
                      </Link>
                      <p className="truncate text-xs text-zinc-500">{row.leadEmail}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <p className="text-zinc-300">{row.projectTitle}</p>
                  {row.agentName ? <p className="text-xs text-zinc-500">{row.agentName}</p> : null}
                </td>
                <td className="px-5 py-4">
                  <p className="text-zinc-200">
                    {row.sentCount} / {row.stepCount} sent
                  </p>
                  {row.simulatedCount > 0 ? (
                    <p className="text-xs text-amber-300/80">{row.simulatedCount} logged only</p>
                  ) : row.lastSentAt ? (
                    <p className="text-xs text-zinc-500">Last {formatDateTime(row.lastSentAt)}</p>
                  ) : (
                    <p className="text-xs text-zinc-500">Not sent yet</p>
                  )}
                </td>
                <td className="whitespace-nowrap px-5 py-4 text-xs text-zinc-400">
                  {row.status === "active"
                    ? row.nextSendAt
                      ? formatDateTime(row.nextSendAt)
                      : "—"
                    : row.status === "paused"
                      ? "Paused"
                      : row.status === "completed"
                        ? "Sequence done"
                        : "—"}
                </td>
                <td className="px-5 py-4">
                  <StatusPill status={row.status} stopReason={row.stopReason} />
                </td>
                <td className="px-5 py-4">
                  <RescueActions enrollmentId={row.id} status={row.status} compact />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
