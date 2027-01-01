import Link from "next/link";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { Bot, ExternalLink, MessagesSquare, Sparkles, TrendingUp } from "lucide-react";
import { db } from "@/lib/db";
import { agents, conversations, leads, projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, EmptyState } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { formatDate } from "@/lib/format";
import { getAssistantCount, getUserPlan } from "@/lib/plans";
import { Progress } from "@/components/ui/progress";
import { NewProjectForm } from "@/components/dashboard/new-project-form";

export const metadata = { title: "My assistants" };

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-black/20 p-3.5">
      <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">{label}</p>
      <p className="mt-1.5 text-sm text-zinc-200">{value}</p>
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
        eyebrow="Build"
        title="My assistants"
        description="Create and manage your AI assistants. Each assistant has its own knowledge base, integrations and public chat link."
        action={<NewProjectForm hasAccess={plan.hasAccess} />}
      />

      <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/[0.12] via-white/[0.03] to-teal-500/[0.07] p-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="brand-icon-chip">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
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
            {plan.hasAccess && assistantLimit !== null ? (
              <Progress
                value={
                  assistantLimit > 0
                    ? Math.min(100, Math.round((assistantCount / assistantLimit) * 100))
                    : 100
                }
                className="mt-3 bg-white/10 [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-emerald-500 [&>[data-slot=progress-indicator]]:to-teal-500"
              />
            ) : null}
          </div>
        </div>
        <Link
          href="/dashboard/plan"
          className="shrink-0 text-xs font-medium text-emerald-300 transition hover:text-emerald-200"
        >
          {!plan.hasAccess
            ? "See plans"
            : assistantLimit !== null && assistantCount >= assistantLimit
              ? "Upgrade plan"
              : "Manage plan"}
        </Link>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Bot className="h-5 w-5" aria-hidden="true" />}
          title="No assistants yet"
          description="Create your first AI assistant, configure its knowledge base, then publish it to start handling conversations."
        />
      ) : (
        <div className="space-y-4">
          {rows.map(({ project, conversationCount, leadCount }) => {
            const agent = agentsByProject.get(project.id) ?? null;
            const published = agent?.status === "ready";
            return (
              <article
                key={project.id}
                className="brand-card group p-6 transition duration-300 hover:border-emerald-500/30"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span className="brand-icon-chip h-11 w-11 rounded-2xl">
                      <Bot className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold tracking-tight text-white">
                          {project.title}
                        </h2>
                        <AssistantStatusBadge status={agent?.status} />
                      </div>
                      {agent?.businessName ? (
                        <p className="mt-1 text-sm text-zinc-400">
                          {agent.businessName}
                          {agent.industry ? ` · ${agent.industry}` : ""}
                        </p>
                      ) : null}
                      {project.description ? (
                        <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-zinc-400">
                          {project.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {published ? (
                      <a
                        href={`/a/${project.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="brand-btn-secondary px-3 py-1.5 text-xs"
                      >
                        Public chat <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    ) : null}
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-200 transition hover:border-emerald-400/60 hover:bg-emerald-500/20"
                    >
                      {agent ? "Open assistant" : "Configure assistant"}
                    </Link>
                  </div>
                </div>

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

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-4 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1.5">
                    <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    Created {formatDate(project.createdAt)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    {agent ? `Last saved ${formatDate(agent.updatedAt)}` : "Not configured yet"}
                  </span>
                </div>

                {!agent ? (
                  <p className="mt-3 text-xs leading-relaxed text-zinc-500">
                    Open this assistant to define its knowledge, tone and greeting, then set it to
                    ready to publish its public chat page.
                  </p>
                ) : agent.status !== "ready" ? (
                  <p className="mt-3 text-xs leading-relaxed text-zinc-500">
                    This assistant is still in {agent.status}. Set its status to ready in the
                    builder to make the public chat page available.
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
