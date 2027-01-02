import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  Gauge,
  Search,
  XCircle,
} from "lucide-react";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { desc, eq } from "drizzle-orm";
import { EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/ui-blocks";
import { Pager, parsePage } from "@/components/pager";
import {
  EXECUTION_PAGE_SIZE,
  formatDuration,
  getExecutionStatsForUser,
  listExecutionsForUser,
} from "@/lib/executions";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Execution logs" };

const kindTabs = [
  { value: "all", label: "All executions" },
  { value: "agent", label: "Agent runs" },
  { value: "workflow", label: "Workflow runs" },
] as const;

export default async function DashboardExecutionsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; project?: string; status?: string; q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const userId = session!.user.id;

  const kind =
    params.kind === "agent" || params.kind === "workflow" ? params.kind : ("all" as const);
  const status =
    params.status === "success" || params.status === "failed"
      ? params.status
      : ("all" as const);
  const q = (params.q ?? "").trim().slice(0, 100);

  const projectRows = await db
    .select({ id: projects.id, title: projects.title })
    .from(projects)
    .where(eq(projects.customerId, userId))
    .orderBy(desc(projects.createdAt));

  const requestedProject = params.project ? Number(params.project) : null;
  const projectId =
    requestedProject && projectRows.some((project) => project.id === requestedProject)
      ? requestedProject
      : null;

  const [result, stats] = await Promise.all([
    listExecutionsForUser(userId, {
      kind,
      projectId,
      status,
      q,
      page: parsePage(params.page),
      pageSize: EXECUTION_PAGE_SIZE,
    }),
    getExecutionStatsForUser(userId),
  ]);

  const hasFilters = kind !== "all" || status !== "all" || Boolean(q) || projectId !== null;

  const query = {
    kind: kind === "all" ? undefined : kind,
    project: projectId ? String(projectId) : undefined,
    status: status === "all" ? undefined : status,
    q: q || undefined,
  };

  function tabHref(value: string) {
    const next = new URLSearchParams();
    if (value !== "all") next.set("kind", value);
    if (projectId) next.set("project", String(projectId));
    if (status !== "all") next.set("status", status);
    if (q) next.set("q", q);
    const qs = next.toString();
    return qs ? `/dashboard/executions?${qs}` : "/dashboard/executions";
  }

  return (
    <div>
      <PageHeader
        eyebrow="Audience"
        title="Execution logs"
        icon={<Activity className="h-5 w-5" aria-hidden="true" />}
        description="Trace every assistant reply and workflow run — model, latency, tokens, steps and errors."
      />

      <div className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total executions"
          value={stats.total.toLocaleString()}
          hint={`${stats.agentRuns.toLocaleString()} agent runs · ${stats.workflowRuns.toLocaleString()} workflow runs`}
          icon={<Activity className="h-4 w-4" aria-hidden="true" />}
          tone="orange"
        />
        <StatCard
          label="Success rate"
          value={stats.successRate === null ? "—" : `${stats.successRate}%`}
          hint={
            stats.total > 0
              ? `${stats.success.toLocaleString()} succeeded · ${stats.failed.toLocaleString()} failed`
              : "No executions recorded yet"
          }
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          tone="green"
        />
        <StatCard
          label="Failed executions"
          value={stats.failed.toLocaleString()}
          hint={stats.failed > 0 ? "Open a failed run to see what went wrong." : "No failed runs recorded."}
          icon={<XCircle className="h-4 w-4" aria-hidden="true" />}
          tone="rose"
        />
        <StatCard
          label="Avg agent response"
          value={stats.agentRuns > 0 ? formatDuration(stats.avgAgentLatencyMs) : "—"}
          hint={
            stats.totalTokens > 0
              ? `${stats.totalTokens.toLocaleString()} tokens reported by the AI provider`
              : stats.workflowRuns > 0
                ? `${formatDuration(stats.avgWorkflowDurationMs)} avg workflow action`
                : "Tokens appear once the provider reports usage."
          }
          icon={<Gauge className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {kindTabs.map((tab) => (
          <Link
            key={tab.value}
            href={tabHref(tab.value)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              kind === tab.value
                ? "border-orange-500/50 bg-orange-500/15 text-orange-100"
                : "border-white/10 text-zinc-400 hover:border-orange-500/30 hover:text-white"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <form
        method="get"
        action="/dashboard/executions"
        className="brand-card mb-5 grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_170px_210px_auto] xl:items-end"
      >
        {kind !== "all" ? <input type="hidden" name="kind" value={kind} /> : null}
        <div>
          <label htmlFor="execution-search" className="mb-1.5 block text-xs font-medium text-zinc-400">
            Search
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              aria-hidden="true"
            />
            <input
              id="execution-search"
              name="q"
              defaultValue={q}
              maxLength={100}
              placeholder="Assistant, workflow, model or error…"
              className="brand-input w-full pl-9"
            />
          </div>
        </div>
        <div>
          <label htmlFor="execution-status-filter" className="mb-1.5 block text-xs font-medium text-zinc-400">
            Status
          </label>
          <select
            id="execution-status-filter"
            name="status"
            defaultValue={status}
            className="brand-input w-full"
          >
            <option value="all">All statuses</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
          </select>
        </div>
        <div>
          <label htmlFor="execution-project-filter" className="mb-1.5 block text-xs font-medium text-zinc-400">
            Assistant
          </label>
          <select
            id="execution-project-filter"
            name="project"
            defaultValue={projectId ? String(projectId) : ""}
            className="brand-input w-full"
          >
            <option value="">All assistants</option>
            {projectRows.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className="brand-btn-primary px-4 py-2.5 text-sm">
            Filter
          </button>
          {hasFilters ? (
            <Link
              href={kind === "all" ? "/dashboard/executions" : `/dashboard/executions?kind=${kind}`}
              className="brand-btn-secondary px-3 py-2.5 text-sm"
            >
              Clear
            </Link>
          ) : null}
        </div>
      </form>

      {result.total === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" aria-hidden="true" />}
          title={hasFilters ? "No matching executions" : "No executions yet"}
          description={
            hasFilters
              ? "Try a different search, status or assistant filter."
              : "Runs appear here as soon as someone chats with a published assistant, you test an assistant in the sandbox, or a lead or booking triggers a workflow."
          }
          action={
            hasFilters ? (
              <Link href="/dashboard/executions" className="brand-btn-secondary px-4 py-2 text-sm">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="brand-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-left text-sm">
              <thead className="border-b border-white/[0.07] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Execution</th>
                  <th className="px-5 py-3 font-medium">Assistant</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Duration</th>
                  <th className="px-5 py-3 font-medium">Detail</th>
                  <th className="px-5 py-3 font-medium">Started</th>
                  <th className="px-5 py-3 text-right font-medium">Trace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {result.rows.map((row) => (
                  <tr key={`${row.kind}-${row.id}`} className="transition hover:bg-white/[0.025]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            row.kind === "agent"
                              ? "border-sky-500/25 bg-sky-500/10 text-sky-300"
                              : "border-orange-500/25 bg-orange-500/10 text-orange-300"
                          }`}
                        >
                          {row.kind === "agent" ? "Agent" : "Workflow"}
                        </span>
                        <Link
                          href={`/dashboard/executions/${row.kind}/${row.id}`}
                          className="truncate font-medium text-white hover:text-orange-200"
                        >
                          {row.name}
                        </Link>
                      </div>
                      <p className="mt-1 text-xs text-zinc-500">{row.subtitle}</p>
                    </td>
                    <td className="max-w-[180px] truncate px-5 py-3.5 text-zinc-300">
                      {row.projectTitle}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 tabular-nums text-zinc-300">
                      {formatDuration(row.durationMs)}
                    </td>
                    <td className="max-w-[260px] px-5 py-3.5">
                      <p className="line-clamp-2 text-xs leading-relaxed text-zinc-400">
                        {row.detail || "—"}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-zinc-400">
                      {formatDateTime(row.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <Link
                        href={`/dashboard/executions/${row.kind}/${row.id}`}
                        className="text-xs font-medium text-orange-300 transition hover:text-orange-200"
                      >
                        View trace
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            page={result.page}
            total={result.total}
            basePath="/dashboard/executions"
            query={query}
            pageSize={result.pageSize}
          />
        </div>
      )}
    </div>
  );
}
