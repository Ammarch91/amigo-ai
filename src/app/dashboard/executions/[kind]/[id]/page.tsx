import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  CircleDot,
  ExternalLink,
  MinusCircle,
  XCircle,
} from "lucide-react";
import { getSession } from "@/lib/session";
import { BackLink, PageHeader, StatusBadge } from "@/components/ui-blocks";
import {
  formatDuration,
  getExecutionTraceForUser,
  type ExecutionKind,
} from "@/lib/executions";
import { formatDateTime, titleCase } from "@/lib/format";
import { workflowActionLabel, workflowTriggerLabel } from "@/lib/workflows";

export const metadata = { title: "Execution trace" };

function stepTone(status: string | undefined) {
  if (status === "success") return "border-green-500/30 bg-green-500/10 text-green-300";
  if (status === "failed") return "border-red-500/30 bg-red-500/10 text-red-300";
  if (status === "skipped") return "border-white/10 bg-white/[0.03] text-zinc-400";
  return "border-sky-500/30 bg-sky-500/10 text-sky-300";
}

function StepIcon({ status }: { status: string | undefined }) {
  if (status === "success") return <CheckCircle2 className="h-4 w-4" aria-hidden="true" />;
  if (status === "failed") return <XCircle className="h-4 w-4" aria-hidden="true" />;
  if (status === "skipped") return <MinusCircle className="h-4 w-4" aria-hidden="true" />;
  return <CircleDot className="h-4 w-4" aria-hidden="true" />;
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-xs text-zinc-500">{label}</dt>
      <dd className="min-w-0 break-words text-right text-sm text-zinc-200">{children}</dd>
    </div>
  );
}

function stepDataValue(value: unknown) {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.trim() ? value : null;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

export default async function ExecutionTracePage({
  params,
}: {
  params: Promise<{ kind: string; id: string }>;
}) {
  const { kind: rawKind, id: rawId } = await params;
  if (rawKind !== "agent" && rawKind !== "workflow") notFound();
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const session = await getSession();
  const trace = await getExecutionTraceForUser(session!.user.id, rawKind as ExecutionKind, id);
  if (!trace) notFound();

  const run = trace.run;
  const isAgent = trace.kind === "agent";
  const durationMs = isAgent ? trace.run.latencyMs : trace.run.durationMs;
  const modeLabel = isAgent
    ? trace.run.mode === "test"
      ? "Sandbox test"
      : "Public chat"
    : workflowTriggerLabel(trace.workflow.triggerEvent);
  const actionTarget = isAgent
    ? ""
    : typeof trace.workflow.actionConfig.url === "string"
      ? trace.workflow.actionConfig.url
      : typeof trace.workflow.actionConfig.to === "string"
        ? trace.workflow.actionConfig.to
        : "";

  return (
    <div>
      <BackLink href="/dashboard/executions">Back to execution logs</BackLink>
      <div className="mt-4">
        <PageHeader
          eyebrow="Execution trace"
          title={isAgent ? `Agent run #${run.id}` : `Workflow run #${run.id}`}
          description={
            isAgent
              ? `${trace.agentName} · ${trace.projectTitle} · ${modeLabel}`
              : `${trace.workflow.name} · ${trace.projectTitle} · ${workflowTriggerLabel(trace.workflow.triggerEvent)}`
          }
          action={
            <>
              <StatusBadge status={run.status} />
              {isAgent ? (
                <Link
                  href={`/dashboard/projects/${trace.projectId}`}
                  className="brand-btn-secondary px-3 py-1.5 text-xs"
                >
                  Open assistant <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <Link
                  href={`/dashboard/projects/${trace.projectId}?tab=integrations`}
                  className="brand-btn-secondary px-3 py-1.5 text-xs"
                >
                  Open workflows <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
              {isAgent && trace.conversation ? (
                <Link
                  href={`/dashboard/conversations/${trace.conversation.id}`}
                  className="brand-btn-secondary px-3 py-1.5 text-xs"
                >
                  View conversation <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </>
          }
        />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <section className="brand-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Trace timeline
              </h2>
              <span className="text-xs text-zinc-500">
                {trace.steps.length} step{trace.steps.length === 1 ? "" : "s"} ·{" "}
                {formatDuration(durationMs)}
              </span>
            </div>
            <ol className="mt-5">
              {trace.steps.map((step, index) => {
                const tone = stepTone(step.status);
                const dataEntries = Object.entries(step.data ?? {}).flatMap(([key, value]) => {
                  const shown = stepDataValue(value);
                  return shown === null ? [] : [[key, shown] as const];
                });
                return (
                  <li
                    key={`${step.label}-${index}`}
                    className="relative flex gap-4 pb-6 last:pb-0"
                  >
                    <div className="relative flex flex-col items-center">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${tone}`}
                      >
                        <StepIcon status={step.status} />
                      </span>
                      {index < trace.steps.length - 1 ? (
                        <span
                          className="absolute top-9 h-[calc(100%-1.5rem)] w-px bg-white/10"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1 pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium text-white">{step.label}</p>
                        <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                          {step.durationMs && step.durationMs > 0 ? (
                            <span className="tabular-nums">{formatDuration(step.durationMs)}</span>
                          ) : null}
                          {step.at ? <span>{formatDateTime(step.at)}</span> : null}
                        </div>
                      </div>
                      {step.detail ? (
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-400">
                          {step.detail}
                        </p>
                      ) : null}
                      {dataEntries.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {dataEntries.map(([key, value]) => (
                            <span
                              key={key}
                              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] text-zinc-400"
                            >
                              <span className="text-zinc-500">{titleCase(key)}</span>
                              <span className="font-medium tabular-nums text-zinc-200">{value}</span>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {isAgent ? (
            <section className="brand-card p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Exchange
              </h2>
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500">
                    Latest visitor message
                  </p>
                  <p className="mt-2 whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/20 p-4 text-sm leading-relaxed text-zinc-200">
                    {trace.run.inputPreview || "No message preview was stored for this run."}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500">
                    Assistant reply
                  </p>
                  {trace.run.status === "success" ? (
                    <p className="mt-2 whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/20 p-4 text-sm leading-relaxed text-zinc-200">
                      {trace.run.outputPreview || "The reply preview was not stored."}
                    </p>
                  ) : (
                    <p className="mt-2 whitespace-pre-wrap break-words rounded-xl border border-red-500/25 bg-red-500/[0.06] p-4 text-sm leading-relaxed text-red-200">
                      {trace.run.error || "The assistant could not produce a reply."}
                    </p>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <section className="brand-card p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Event payload
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Data captured when the workflow was triggered.
              </p>
              <pre className="brand-scroll mt-4 max-h-[420px] overflow-auto rounded-xl border border-white/10 bg-black/30 p-4 text-xs leading-relaxed text-zinc-300">
                {JSON.stringify(trace.run.payload ?? {}, null, 2).slice(0, 20000)}
              </pre>
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          <section className="brand-card p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Run details
            </h2>
            <dl className="mt-3 divide-y divide-white/[0.06]">
              <DetailRow label="Type">{isAgent ? "Agent run" : "Workflow run"}</DetailRow>
              <DetailRow label="Status">
                <StatusBadge status={run.status} />
              </DetailRow>
              <DetailRow label="Assistant">{trace.projectTitle}</DetailRow>
              {isAgent ? (
                <>
                  <DetailRow label="Mode">{modeLabel}</DetailRow>
                  <DetailRow label="Source">{titleCase(trace.run.source)}</DetailRow>
                  {trace.run.host ? <DetailRow label="Host">{trace.run.host}</DetailRow> : null}
                  <DetailRow label="Model">{trace.run.model || "—"}</DetailRow>
                  <DetailRow label="Latency">{formatDuration(trace.run.latencyMs)}</DetailRow>
                  <DetailRow label="Messages">{trace.run.messageCount.toLocaleString()}</DetailRow>
                  {trace.run.totalTokens !== null ? (
                    <DetailRow label="Tokens">
                      {trace.run.totalTokens.toLocaleString()}
                      {trace.run.promptTokens !== null || trace.run.completionTokens !== null
                        ? ` (${(trace.run.promptTokens ?? 0).toLocaleString()} in / ${(trace.run.completionTokens ?? 0).toLocaleString()} out)`
                        : ""}
                    </DetailRow>
                  ) : null}
                  <DetailRow label="Conversation">
                    {trace.conversation ? (
                      <Link
                        href={`/dashboard/conversations/${trace.conversation.id}`}
                        className="text-orange-300 hover:text-orange-200"
                      >
                        #{trace.conversation.id}
                      </Link>
                    ) : (
                      "Not stored"
                    )}
                  </DetailRow>
                </>
              ) : (
                <>
                  <DetailRow label="Workflow">{trace.workflow.name}</DetailRow>
                  <DetailRow label="Trigger">
                    {workflowTriggerLabel(trace.workflow.triggerEvent)}
                  </DetailRow>
                  <DetailRow label="Action">
                    {workflowActionLabel(trace.workflow.actionType)}
                    {actionTarget ? (
                      <span className="mt-1 block break-all text-xs text-zinc-400">
                        {actionTarget}
                      </span>
                    ) : null}
                  </DetailRow>
                  <DetailRow label="Workflow state">
                    {trace.workflow.isActive ? "Active" : "Paused"}
                  </DetailRow>
                  <DetailRow label="Duration">{formatDuration(trace.run.durationMs)}</DetailRow>
                </>
              )}
              <DetailRow label="Started">{formatDateTime(run.createdAt)}</DetailRow>
            </dl>
          </section>

          {isAgent && trace.conversation ? (
            <section className="brand-card p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Conversation
              </h2>
              <dl className="mt-3 divide-y divide-white/[0.06]">
                <DetailRow label="Visitor">
                  {trace.conversation.visitorName.trim() || "Anonymous visitor"}
                </DetailRow>
                {trace.conversation.visitorEmail ? (
                  <DetailRow label="Email">{trace.conversation.visitorEmail}</DetailRow>
                ) : null}
                <DetailRow label="Status">
                  <StatusBadge status={trace.conversation.status} />
                </DetailRow>
                <DetailRow label="Messages">
                  {trace.conversation.messageCount.toLocaleString()}
                </DetailRow>
                {trace.conversation.leadId ? (
                  <DetailRow label="Lead">Captured</DetailRow>
                ) : null}
              </dl>
              <Link
                href={`/dashboard/conversations/${trace.conversation.id}`}
                className="brand-btn-secondary mt-4 inline-flex px-3 py-1.5 text-xs"
              >
                Open conversation <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
