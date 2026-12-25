import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projectMilestones, projects, services } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatCard, StatusBadge } from "@/components/ui-blocks";
import { AgentWorkspace } from "@/components/agent-workspace";
import { getAgentByProject, serializeAgent } from "@/lib/agents";
import { formatDate } from "@/lib/format";
import { getProjectAnalytics } from "@/lib/conversations";
import { AnalyticsBars } from "@/components/analytics-bars";

export const metadata = { title: "Project details" };

export default async function DashboardProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ google?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const projectId = Number(id);
  if (!Number.isFinite(projectId)) notFound();

  const session = await getSession();
  const rows = await db
    .select({ project: projects, serviceTitle: services.title })
    .from(projects)
    .leftJoin(services, eq(projects.serviceId, services.id))
    .where(and(eq(projects.id, projectId), eq(projects.customerId, session!.user.id)))
    .limit(1);
  const row = rows[0];
  if (!row) notFound();
  const { project } = row;

  const [milestones, agentRow, analytics] = await Promise.all([
    db
      .select()
      .from(projectMilestones)
      .where(eq(projectMilestones.projectId, project.id))
      .orderBy(asc(projectMilestones.sortOrder)),
    getAgentByProject(project.id),
    getProjectAnalytics(project.id),
  ]);
  const agent = agentRow ? serializeAgent(agentRow) : null;

  return (
    <div>
      <Link href="/dashboard/projects" className="text-sm text-violet-300 hover:text-violet-200">
        ← Back to projects
      </Link>
      <div className="mt-4">
        <PageHeader
          title={project.title}
          description={row.serviceTitle ?? "Custom project"}
          action={<StatusBadge status={project.status} />}
        />
      </div>

      <div className="brand-card p-6">
        {project.description && (
          <p className="text-sm leading-relaxed text-zinc-400">{project.description}</p>
        )}

        <div className="mt-5">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Progress</span>
            <span>{project.progress}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500"
              style={{ width: `${project.progress}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            Expected delivery: {project.deadline ? formatDate(project.deadline) : "To be scheduled"}
          </p>
        </div>

        {milestones.length > 0 && (
          <div className="mt-6 border-t border-white/10 pt-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Milestones</h2>
            <ul className="mt-4 space-y-3">
              {milestones.map((milestone) => (
                <li
                  key={milestone.id}
                  className="flex items-start justify-between gap-4 rounded-xl border border-white/10 p-4"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{milestone.title}</p>
                    {milestone.description && (
                      <p className="mt-1 text-xs text-zinc-400">{milestone.description}</p>
                    )}
                    {milestone.dueDate && (
                      <p className="mt-1 text-xs text-zinc-500">Due {formatDate(milestone.dueDate)}</p>
                    )}
                  </div>
                  <StatusBadge status={milestone.status} />
                </li>
              ))}
            </ul>
          </div>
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
          projectId={project.id}
          initialAgent={agent}
          initialTab={query.google ? "integrations" : "builder"}
        />
      </div>
    </div>
  );
}
