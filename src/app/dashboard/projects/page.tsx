import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { projectMilestones, projects, services } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatusBadge, EmptyState, Card } from "@/components/ui-blocks";
import { formatDate } from "@/lib/format";
import { getAssistantCount, getUserPlan } from "@/lib/plans";
import { Progress } from "@/components/ui/progress";
import { NewProjectForm } from "@/components/dashboard/new-project-form";

export const metadata = { title: "My projects" };

export default async function MyProjectsPage() {
  const session = await getSession();
  const [plan, assistantCount] = await Promise.all([
    getUserPlan(session!.user.id),
    getAssistantCount(session!.user.id),
  ]);
  const assistantLimit = plan.hasAccess ? plan.limits.maxAssistants : 0;
  const rows = await db
    .select({ project: projects, serviceTitle: services.title })
    .from(projects)
    .leftJoin(services, eq(projects.serviceId, services.id))
    .where(eq(projects.customerId, session!.user.id))
    .orderBy(desc(projects.createdAt));

  const ids = rows.map((r) => r.project.id);
  const milestones = ids.length
    ? await db
        .select()
        .from(projectMilestones)
        .where(inArray(projectMilestones.projectId, ids))
        .orderBy(projectMilestones.sortOrder)
    : [];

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
          {rows.map(({ project, serviceTitle }) => {
            const list = milestones.filter((m) => m.projectId === project.id);
            return (
              <Card key={project.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-white">{project.title}</h2>
                    <p className="mt-1 text-sm text-zinc-400">{serviceTitle ?? "Custom project"}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={project.status} />
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/20"
                    >
                      Open project
                    </Link>
                  </div>
                </div>

                {project.description && (
                  <p className="mt-4 text-sm leading-relaxed text-zinc-400">{project.description}</p>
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

                {list.length > 0 && (
                  <ul className="mt-6 space-y-3">
                    {list.map((m) => (
                      <li key={m.id} className="flex items-start justify-between gap-4 rounded-xl border border-white/10 p-4">
                        <div>
                          <p className="text-sm font-medium text-white">{m.title}</p>
                          {m.description && (
                            <p className="mt-1 text-xs text-zinc-400">{m.description}</p>
                          )}
                          {m.dueDate && (
                            <p className="mt-1 text-xs text-zinc-500">Due {formatDate(m.dueDate)}</p>
                          )}
                        </div>
                        <StatusBadge status={m.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
