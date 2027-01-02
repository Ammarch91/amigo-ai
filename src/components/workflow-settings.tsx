"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  CircleAlert,
  Loader2,
  Plus,
  Power,
  RotateCw,
  Trash2,
  Zap,
} from "lucide-react";

type WorkflowRun = {
  id: number;
  event: string;
  status: string;
  detail: string;
  createdAt: string;
};

type WorkflowRecord = {
  id: number;
  name: string;
  triggerEvent: string;
  triggerLabel: string;
  conditions: { source?: string };
  actionType: string;
  actionLabel: string;
  actionSummary: string;
  isActive: boolean;
  runCount: number;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  createdAt: string;
  runs: WorkflowRun[];
};

type ListData = {
  workflows: WorkflowRecord[];
  featureEnabled: boolean;
  planName: string;
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-orange-500";

const sourceLabel: Record<string, string> = {
  "": "Any source",
  chat: "Chat form",
  booking: "Booking form",
};

function formatWhen(value: string | null) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function WorkflowSettings({ apiBase }: { apiBase: string }) {
  const confirm = useConfirm();
  const [data, setData] = useState<ListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [triggerEvent, setTriggerEvent] = useState("lead.created");
  const [conditionSource, setConditionSource] = useState("");
  const [actionType, setActionType] = useState("webhook");
  const [actionUrl, setActionUrl] = useState("");
  const [actionEmail, setActionEmail] = useState("");
  const [actionSubject, setActionSubject] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(apiBase);
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load workflows.");
      setData(json.data as ListData);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load workflows.");
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch(apiBase);
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load workflows.");
        if (active) {
          setData(json.data as ListData);
          setLoadError(null);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : "Could not load workflows.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [apiBase]);

  async function createWorkflow(event: React.FormEvent) {
    event.preventDefault();
    setCreating(true);
    try {
      const actionConfig =
        actionType === "webhook"
          ? { url: actionUrl.trim() }
          : { to: actionEmail.trim(), subject: actionSubject.trim() };
      const res = await fetch(apiBase, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          triggerEvent,
          conditions: { source: conditionSource },
          actionType,
          actionConfig,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not add the workflow.");
      setName("");
      setActionUrl("");
      setActionEmail("");
      setActionSubject("");
      toast.success("Workflow added");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add the workflow.");
    } finally {
      setCreating(false);
    }
  }

  async function toggleWorkflow(workflow: WorkflowRecord) {
    setBusyId(workflow.id);
    try {
      const res = await fetch(`${apiBase}/${workflow.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !workflow.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update the workflow.");
      toast.success(workflow.isActive ? "Workflow paused" : "Workflow activated");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the workflow.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeWorkflow(workflow: WorkflowRecord) {
    const confirmed = await confirm({
      title: "Delete this workflow?",
      description: "Deleting the workflow also removes its run history. This cannot be undone.",
      confirmLabel: "Delete workflow",
      tone: "danger",
    });
    if (!confirmed) return;
    setBusyId(workflow.id);
    try {
      const res = await fetch(`${apiBase}/${workflow.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not delete the workflow.");
      toast.success("Workflow deleted");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the workflow.");
    } finally {
      setBusyId(null);
    }
  }

  const workflowsEnabled = data?.featureEnabled !== false;

  return (
    <div className="space-y-5">
      <section className="brand-card p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/15 text-orange-300">
            <Zap className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">Workflows</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Automate follow-up when a lead is captured or a call is booked — send a
              signed webhook or an email alert, optionally only for a specific source.
            </p>
            {data ? (
              <p className="mt-1.5 text-xs text-zinc-500">
                {!data.featureEnabled
                  ? `Workflows aren't included in your ${data.planName} plan.`
                  : `${data.workflows.length} workflow${data.workflows.length === 1 ? "" : "s"} configured on ${data.planName}.`}
              </p>
            ) : null}
          </div>
        </div>

        {data && !data.featureEnabled ? (
          <p className="mt-4 rounded-xl border border-orange-500/25 bg-orange-500/10 px-4 py-3 text-sm text-orange-200">
            Workflows aren&apos;t included in your current plan.{" "}
            <Link href="/dashboard/plan" className="underline hover:text-white">
              Upgrade to Scale to unlock
            </Link>
          </p>
        ) : null}

        <form onSubmit={createWorkflow} className="mt-5 grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="workflow-name" className="mb-1.5 block text-sm text-zinc-300">
                Workflow name
              </label>
              <input
                id="workflow-name"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Notify sales on new lead"
                className={inputClass}
                disabled={!workflowsEnabled}
              />
            </div>
            <div>
              <label htmlFor="workflow-trigger" className="mb-1.5 block text-sm text-zinc-300">
                When
              </label>
              <select
                id="workflow-trigger"
                value={triggerEvent}
                onChange={(event) => setTriggerEvent(event.target.value)}
                className={inputClass}
                disabled={!workflowsEnabled}
              >
                <option value="lead.created">New lead captured</option>
                <option value="booking.created">New booking created</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="workflow-source" className="mb-1.5 block text-sm text-zinc-300">
                Only for source
              </label>
              <select
                id="workflow-source"
                value={conditionSource}
                onChange={(event) => setConditionSource(event.target.value)}
                className={inputClass}
                disabled={!workflowsEnabled}
              >
                <option value="">Any source</option>
                <option value="chat">Chat form</option>
                <option value="booking">Booking form</option>
              </select>
            </div>
            <div>
              <label htmlFor="workflow-action" className="mb-1.5 block text-sm text-zinc-300">
                Then
              </label>
              <select
                id="workflow-action"
                value={actionType}
                onChange={(event) => setActionType(event.target.value)}
                className={inputClass}
                disabled={!workflowsEnabled}
              >
                <option value="webhook">Send a webhook</option>
                <option value="email_notification">Send an email alert</option>
              </select>
            </div>
          </div>

          {actionType === "webhook" ? (
            <div>
              <label htmlFor="workflow-url" className="mb-1.5 block text-sm text-zinc-300">
                Webhook URL
              </label>
              <input
                id="workflow-url"
                type="url"
                required
                value={actionUrl}
                onChange={(event) => setActionUrl(event.target.value)}
                placeholder="https://example.com/hooks/new-lead"
                className={inputClass}
                disabled={!workflowsEnabled}
              />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="workflow-email" className="mb-1.5 block text-sm text-zinc-300">
                  Send alerts to
                </label>
                <input
                  id="workflow-email"
                  type="email"
                  required
                  value={actionEmail}
                  onChange={(event) => setActionEmail(event.target.value)}
                  placeholder="sales@example.com"
                  className={inputClass}
                  disabled={!workflowsEnabled}
                />
              </div>
              <div>
                <label htmlFor="workflow-subject" className="mb-1.5 block text-sm text-zinc-300">
                  Subject <span className="text-zinc-500">(optional)</span>
                </label>
                <input
                  id="workflow-subject"
                  value={actionSubject}
                  onChange={(event) => setActionSubject(event.target.value)}
                  placeholder="New lead from your assistant"
                  maxLength={160}
                  className={inputClass}
                  disabled={!workflowsEnabled}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating || !workflowsEnabled}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-700 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add workflow
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        {loading ? (
          <div className="brand-card flex items-center gap-2 p-6 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading workflows…
          </div>
        ) : loadError ? (
          <div className="brand-card p-6">
            <p className="flex items-center gap-2 text-sm text-red-400">
              <CircleAlert className="h-4 w-4" /> {loadError}
            </p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void load();
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
            >
              <RotateCw className="h-3.5 w-3.5" /> Try again
            </button>
          </div>
        ) : data && data.workflows.length > 0 ? (
          data.workflows.map((workflow) => {
            const busy = busyId === workflow.id;
            const source = workflow.conditions?.source ?? "";
            return (
              <div key={workflow.id} className="brand-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-white">{workflow.name}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          workflow.isActive
                            ? "bg-orange-500/15 text-orange-300"
                            : "bg-white/10 text-zinc-400"
                        }`}
                      >
                        {workflow.isActive ? "Active" : "Paused"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-400">
                      <span className="text-zinc-300">{workflow.triggerLabel}</span>
                      {source ? ` (${sourceLabel[source] ?? source})` : " (any source)"} →{" "}
                      <span className="text-zinc-300">{workflow.actionLabel}</span>
                      {workflow.actionSummary ? ` · ${workflow.actionSummary}` : ""}
                    </p>
                    <p className="mt-2 text-xs text-zinc-500">
                      {workflow.runCount} run{workflow.runCount === 1 ? "" : "s"} · Last run{" "}
                      {formatWhen(workflow.lastRunAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleWorkflow(workflow)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5 disabled:opacity-60"
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Power className="h-3.5 w-3.5" />
                      )}
                      {workflow.isActive ? "Pause" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeWorkflow(workflow)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 transition hover:bg-red-500/10 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {workflow.runs.length > 0 ? (
                  <div className="mt-4 border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                        Recent runs
                      </p>
                      <Link
                        href="/dashboard/executions?kind=workflow"
                        className="text-[11px] font-medium text-orange-300 transition hover:text-orange-200"
                      >
                        Execution logs
                      </Link>
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {workflow.runs.map((run) => (
                        <li
                          key={run.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                run.status === "success" ? "bg-orange-400" : "bg-red-400"
                              }`}
                            />
                            <span className="text-zinc-300">{run.event}</span>
                            <span className="truncate text-zinc-500">
                              {run.status}
                              {run.detail ? ` · ${run.detail}` : ""}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-3 text-zinc-500">
                            {formatWhen(run.createdAt)}
                            <Link
                              href={`/dashboard/executions/workflow/${run.id}`}
                              className="font-medium text-orange-300 transition hover:text-orange-200"
                            >
                              Trace
                            </Link>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            );
          })
        ) : (
          <div className="brand-card p-6 text-sm text-zinc-400">
            No workflows yet. Add one above to automate what happens after a lead or
            booking.
          </div>
        )}
      </section>
    </div>
  );
}
