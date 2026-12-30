import Link from "next/link";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, conversations, leads, projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, EmptyState, Card } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { formatDate } from "@/lib/format";
import { getAssistantCount, getUserPlan } from "@/lib/plans";
import { Progress } from "@/components/ui/progress";
import { NewProjectForm } from "@/components/dashboard/new-project-form";

export const metadata = { title: "My assistants" };

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 p-3.5">
      <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="mt-1 text-sm text-zinc-200">{value}</p>
    </div>
  );
}

export default async function MyProjectsPage() {
  const session = await getSession();
  const [plan, assistantCount] = await Promise.all([
    getUserPlan(session!.user.id),
    getAssistantCount(session!.user.id),
  ]);
  const assistantLimit = plan.hasAccess ? plan.limits.maxAssistants : 0;

  const rows = await db
    .select({
      project: projects,
      conversationCount: sql<string>`(select count(*) from ${conversations} where ${conversations.projectId} = ${projects.id})`,
      leadCount: sql<string>`(select count(*) from ${leads} where ${leads.projectId} = ${projects.id})`,
    })
    .from(projects)
    .where(eq(projects.customerId, session!.user.id))
    .orderBy(desc(projects.createdAt));

  const projectIds = rows.map((row) => row.project.id);
  const agentRows = projectIds.length
    ? await db.select().from(agents).where(inArray(agents.projectId, projectIds))
    : [];
  const agentsByProject = new Map(agentRows.map((agent) => [agent.projectId, agent]));

  return (
    <div>
      <PageHeader
        title="My assistants"
        description="Create and manage your AI assistants. Each assistant has its own knowledge base, integrations and public chat link."
      />

      <div className="mb-6 flex justify-end">
        <NewProjectForm hasAccess={plan.hasAccess} />
      </div>

      <div className="mb-6 brand-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white">Published assistants</p>
            {plan.hasAccess ? (
              <p className="mt-1 text-sm text-zinc-400">
                {assistantLimit === null
                  ? `${assistantCount} used · Unlimited on your plan`
                  : `${assistantCount} of ${assistantLimit} used on ${plan.planName}`}
              </p>
            ) : (
              <p className="mt-1 text-sm text-zinc-400">
                No active plan — choose a plan to publish assistants.
              </p>
            )}
          </div>
          <Link
            href="/dashboard/plan"
            className="shrink-0 text-xs text-violet-300 hover:text-violet-200"
          >
            {!plan.hasAccess
              ? "See plans"
              : assistantLimit !== null && assistantCount >= assistantLimit
                ? "Upgrade"
                : "Manage plan"}
          </Link>
        </div>
        {plan.hasAccess && assistantLimit !== null ? (
          <Progress
            value={assistantLimit > 0 ? Math.min(100, Math.round((assistantCount / assistantLimit) * 100)) : 100}
            className="mt-3 bg-white/10 [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-violet-500 [&>[data-slot=progress-indicator]]:to-fuchsia-500"
          />
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No assistants yet"
          description="Create your first AI assistant, configure its knowledge base, then publish it to start handling conversations."
        />
      ) : (
        <div className="space-y-6">
          {rows.map(({ project, conversationCount, leadCount }) => {
            const agent = agentsByProject.get(project.id) ?? null;
            const published = agent?.status === "ready";
            return (
              <Card key={project.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-white">{project.title}</h2>
                      <AssistantStatusBadge status={agent?.status} />
                    </div>
                    {agent?.businessName ? (
                      <p className="mt-1 text-sm text-zinc-400">
                        {agent.businessName}
                        {agent.industry ? ` · ${agent.industry}` : ""}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {published ? (
                      <a
                        href={`/a/${project.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/5"
                      >
                        Public chat ↗
                      </a>
                    ) : null}
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/20"
                    >
                      {agent ? "Open assistant" : "Configure assistant"}
                    </Link>
                  </div>
                </div>

                {project.description && (
                  <p className="mt-4 text-sm leading-relaxed text-zinc-400">{project.description}</p>
                )}

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Fact
                    label="Knowledge base"
                    value={
                      agent?.knowledgeBase
                        ? `${agent.knowledgeBase.length.toLocaleString()} characters`
                        : "Not added"
                    }
                  />
                  <Fact label="Products" value={agent ? String(agent.products.length) : "—"} />
                  <Fact label="FAQs" value={agent ? String(agent.faqs.length) : "—"} />
                  <Fact
                    label="Activity"
                    value={`${Number(conversationCount)} chats · ${Number(leadCount)} leads`}
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-zinc-500">
                  <span>Created {formatDate(project.createdAt)}</span>
                  <span>
                    {agent ? `Last saved ${formatDate(agent.updatedAt)}` : "Not configured yet"}
                  </span>
                </div>

                {!agent ? (
                  <p className="mt-3 text-xs text-zinc-500">
                    Open this assistant to define its knowledge, tone and greeting, then set it to
                    ready to publish its public chat page.
                  </p>
                ) : agent.status !== "ready" ? (
                  <p className="mt-3 text-xs text-zinc-500">
                    This assistant is still in {agent.status}. Set its status to ready in the
                    builder to make the public chat page available.
                  </p>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
