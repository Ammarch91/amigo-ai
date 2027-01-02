"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  CircleAlert,
  Loader2,
  Pencil,
  Plus,
  Power,
  RotateCw,
  Trash2,
  Workflow,
} from "lucide-react";
import {
  WorkflowBuilder,
  type WorkflowRecord,
} from "@/components/workflow-builder";
import { createStarterGraph } from "@/lib/workflow-graph";

type ListData = {
  workflows: WorkflowRecord[];
  featureEnabled: boolean;
  llmEnabled: boolean;
  planName: string;
  workflowCount: number;
  monthlyRunsUsed: number;
  limits: {
    maxWorkflows: number | null;
    maxWorkflowNodes: number | null;
    monthlyWorkflowRuns: number | null;
  };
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
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [editing, setEditing] = useState<WorkflowRecord | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(apiBase);
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load workflows.");
      setData(json.data as ListData);
      setLoadError(null);
      return json.data as ListData;
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load workflows.");
      return null;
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
    if (name.trim().length < 2) {
      toast.error("Give the workflow a name.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch(apiBase, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          graph: createStarterGraph(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not add the workflow.");
      const created = json.data.workflow as WorkflowRecord;
      setName("");
      toast.success("Draft workflow created");
      await load();
      setEditing(created);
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

  const featureEnabled = data?.featureEnabled !== false;
  const workflows = data?.workflows ?? [];
  const atWorkflowLimit =
    Boolean(data) &&
    data!.limits.maxWorkflows !== null &&
    data!.workflowCount >= data!.limits.maxWorkflows!;
  const canCreate = featureEnabled && !atWorkflowLimit;

  return (
    <div className="space-y-6">
      <section className="brand-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="brand-eyebrow mb-2">Automation</p>
            <h2 className="flex items-center gap-2.5 text-lg font-semibold text-white">
              <span className="brand-icon-chip h-9 w-9 rounded-xl">
                <Workflow className="h-4 w-4" aria-hidden="true" />
              </span>
              Workflows
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
              Build visual automations with triggers, AI processors, branching conditions and actions.
              Runs are recorded in Execution logs with a full node-by-node trace.
            </p>
          </div>
          {data ? (
            <span className="rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs font-medium text-orange-200">
              {data.planName} plan · {featureEnabled ? "workflows enabled" : "upgrade required"}
            </span>
          ) : null}
        </div>

        {featureEnabled && data ? (
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-zinc-400">
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1">
              {data.limits.maxWorkflows === null
                ? "Unlimited workflows"
                : `${data.workflowCount} of ${data.limits.maxWorkflows} workflow${data.limits.maxWorkflows === 1 ? "" : "s"} used`}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1">
              {data.limits.maxWorkflowNodes === null
                ? "Unlimited nodes"
                : `Up to ${data.limits.maxWorkflowNodes} nodes per workflow`}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1">
              {data.limits.monthlyWorkflowRuns === null
                ? "Unlimited runs"
                : `${data.monthlyRunsUsed} of ${data.limits.monthlyWorkflowRuns.toLocaleString()} runs used this month`}
            </span>
          </div>
        ) : null}

        {!featureEnabled ? (
          <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm text-amber-200">
            Workflows are available on the Growth and Scale plans. You can still open and edit
            drafts, but publishing and live runs require an upgrade.
          </p>
        ) : atWorkflowLimit && data ? (
          <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm text-amber-200">
            Your {data.planName} plan includes {data.limits.maxWorkflows} workflow
            {data.limits.maxWorkflows === 1 ? "" : "s"} across your account. Delete one or upgrade
            to Scale to add more.
          </p>
        ) : null}

        <form onSubmit={createWorkflow} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="workflow-name" className="sr-only">
            Workflow name
          </label>
          <input
            id="workflow-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            placeholder="e.g. Lead Qualification Flow"
            disabled={creating || !canCreate}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-orange-500 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={creating || !canCreate}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-700 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            New workflow
          </button>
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
        ) : workflows.length > 0 ? (
          workflows.map((workflow) => {
            const busy = busyId === workflow.id;
            const statusLabel =
              workflow.status === "draft"
                ? "Draft"
                : workflow.hasUnpublishedChanges
                  ? "Unpublished changes"
                  : "Production";
            return (
              <div key={workflow.id} className="brand-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-white">{workflow.name}</p>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          workflow.status === "draft"
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                            : workflow.hasUnpublishedChanges
                              ? "border-sky-500/30 bg-sky-500/10 text-sky-200"
                              : "border-green-500/30 bg-green-500/10 text-green-200"
                        }`}
                      >
                        {statusLabel}
                      </span>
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
                      <span className="text-zinc-300">{workflow.triggerLabel}</span> →{" "}
                      <span className="text-zinc-300">{workflow.actionSummary || workflow.actionLabel}</span>
                    </p>
                    <p className="mt-2 text-xs text-zinc-500">
                      {workflow.nodeCount} node{workflow.nodeCount === 1 ? "" : "s"} · {workflow.runCount} run
                      {workflow.runCount === 1 ? "" : "s"} · Last run {formatWhen(workflow.lastRunAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(workflow)}
                      className="brand-btn-primary px-3 py-1.5 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Open builder
                    </button>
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

                {workflow.runs && workflow.runs.length > 0 ? (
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
            No workflows yet. Create one above to start building a visual automation.
          </div>
        )}
      </section>

      {editing ? (
        <WorkflowBuilder
          apiBase={apiBase}
          workflow={editing}
          maxNodes={data?.limits.maxWorkflowNodes ?? null}
          llmEnabled={data?.llmEnabled ?? false}
          onClose={() => {
            setEditing(null);
            void load();
          }}
          onUpdated={async (updated) => {
            if (updated) {
              setEditing((prev) => (prev && prev.id === updated.id ? updated : prev));
            }
            await load();
          }}
        />
      ) : null}
    </div>
  );
}
