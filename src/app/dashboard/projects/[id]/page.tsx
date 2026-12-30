import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatCard } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { AgentWorkspace } from "@/components/agent-workspace";
import { getAgentByProject, serializeAgent } from "@/lib/agents";
import { formatDate } from "@/lib/format";
import { getProjectAnalytics } from "@/lib/conversations";
import { AnalyticsBars } from "@/components/analytics-bars";

export const metadata = { title: "Assistant details" };

export default async function DashboardProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ google?: string; tab?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const projectId = Number(id);
  if (!Number.isFinite(projectId)) notFound();
  const initialTab =
    query.google || query.tab === "integrations"
      ? "integrations"
      : query.tab === "sandbox"
        ? "sandbox"
        : "builder";

  const session = await getSession();
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.customerId, session!.user.id)))
    .limit(1);
  const project = rows[0];
  if (!project) notFound();

  const [agentRow, analytics] = await Promise.all([
    getAgentByProject(project.id),
    getProjectAnalytics(project.id),
  ]);
  const agent = agentRow ? serializeAgent(agentRow) : null;
  const isPublished = agent?.status === "ready";

  return (
    <div>
      <Link href="/dashboard/projects" className="text-sm text-violet-300 hover:text-violet-200">
        ← Back to assistants
      </Link>
      <div className="mt-4">
        <PageHeader
          title={project.title}
          description={
            agent?.businessName
              ? `${agent.businessName}${agent.industry ? ` · ${agent.industry}` : ""} · Created ${formatDate(project.createdAt)}`
              : `Created ${formatDate(project.createdAt)}`
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              <AssistantStatusBadge status={agent?.status} />
              {isPublished ? (
                <a
                  href={`/a/${project.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/5"
                >
                  Public chat ↗
                </a>
              ) : null}
            </div>
          }
        />
      </div>

      <div className="brand-card p-6">
        {project.description && (
          <p className="text-sm leading-relaxed text-zinc-400">{project.description}</p>
        )}

        {!agent ? (
          <div className={`${project.description ? "mt-5" : ""} rounded-xl border border-dashed border-white/15 p-5`}>
            <p className="text-sm font-medium text-white">Not configured yet</p>
            <p className="mt-1 text-sm text-zinc-400">
              Use the builder below to define this assistant&apos;s knowledge, tone and greeting.
              It can&apos;t be published or receive conversations until you save its configuration.
            </p>
          </div>
        ) : agent.status !== "ready" ? (
          <div className={`${project.description ? "mt-5" : ""} rounded-xl border border-dashed border-white/15 p-5`}>
            <p className="text-sm font-medium text-white">
              {agent.status === "testing" ? "Still testing" : "Draft"}
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              Set the assistant status to ready in the builder to publish its public chat page and
              start handling conversations.
            </p>
          </div>
        ) : (
          <p className={`${project.description ? "mt-5" : ""} text-xs text-zinc-500`}>
            {agent.name || "Your assistant"} is live. Share the public chat link above or embed it
            on your website.
          </p>
        )}
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Assistant activity
          </h2>
          <Link
            href={`/dashboard/conversations?project=${project.id}`}
            className="text-xs text-violet-300 hover:text-violet-200"
          >
            View conversations →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Conversations"
            value={String(analytics.conversations)}
            hint={`${analytics.messages} messages`}
          />
          <StatCard label="Leads captured" value={String(analytics.leads)} />
          <StatCard
            label="Conversion"
            value={`${analytics.conversionRate}%`}
            hint={`${analytics.converted} of ${analytics.conversations} chats`}
          />
          <StatCard label="Bookings" value={String(analytics.bookings)} hint="Confirmed calls" />
        </div>
        <div className="mt-4">
          <AnalyticsBars daily={analytics.daily} />
        </div>
      </section>

      <div className="mt-6">
        <AgentWorkspace
          apiBase={`/api/account/projects/${project.id}/agent`}
          webhookApiBase={`/api/account/projects/${project.id}/webhooks`}
          workflowApiBase={`/api/account/projects/${project.id}/workflows`}
          projectId={project.id}
          initialAgent={agent}
          initialTab={initialTab}
        />
      </div>
    </div>
  );
}
