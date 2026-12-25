import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { EmptyState, PageHeader } from "@/components/ui-blocks";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";
import { listConversationsForUser } from "@/lib/conversations";
import { formatDateTime } from "@/lib/format";
import { getMonthlyConversationCount, getUserPlan } from "@/lib/plans";
import { Progress } from "@/components/ui/progress";

export const metadata = { title: "Conversations" };

export default async function DashboardConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; page?: string }>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const userId = session!.user.id;

  const [plan, conversationCount] = await Promise.all([
    getUserPlan(userId),
    getMonthlyConversationCount(userId),
  ]);
  const conversationLimit = plan.hasAccess ? plan.limits.monthlyConversations : 0;

  const projectRows = await db
    .select({ id: projects.id, title: projects.title })
    .from(projects)
    .where(eq(projects.customerId, userId))
    .orderBy(desc(projects.createdAt));

  const requested = params.project ? Number(params.project) : null;
  const projectId =
    requested && projectRows.some((project) => project.id === requested) ? requested : null;

  const result = await listConversationsForUser(userId, {
    projectId,
    page: parsePage(params.page),
    pageSize: PAGE_SIZE,
  });

  return (
    <div>
      <PageHeader
        title="Conversations"
        description="Every chat with your published assistants — including visitors who never left their details."
      />

      <div className="mb-6 brand-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white">Conversations this month</p>
            {plan.hasAccess ? (
              <p className="mt-1 text-sm text-zinc-400">
                {conversationLimit === null
                  ? `${conversationCount.toLocaleString()} used · Unlimited on your plan`
                  : `${conversationCount.toLocaleString()} of ${conversationLimit.toLocaleString()} used on ${plan.planName}`}
              </p>
            ) : (
              <p className="mt-1 text-sm text-zinc-400">
                No active plan — assistants aren&apos;t accepting new conversations.
              </p>
            )}
          </div>
          <Link
            href="/dashboard/plan"
            className="shrink-0 text-xs text-violet-300 hover:text-violet-200"
          >
            {!plan.hasAccess
              ? "See plans"
              : conversationLimit !== null && conversationCount >= conversationLimit
                ? "Upgrade"
                : "Manage plan"}
          </Link>
        </div>
        {plan.hasAccess && conversationLimit !== null ? (
          <Progress
            value={
              conversationLimit > 0
                ? Math.min(100, Math.round((conversationCount / conversationLimit) * 100))
                : 100
            }
            className="mt-3 bg-white/10 [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-violet-500 [&>[data-slot=progress-indicator]]:to-fuchsia-500"
          />
        ) : null}
        <p className="mt-2 text-xs text-zinc-500">Resets on the 1st of each month.</p>
      </div>

      {projectRows.length > 1 ? (
        <div className="mb-5 flex flex-wrap gap-2">
          <Link
            href="/dashboard/conversations"
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              projectId === null
                ? "border-violet-500/60 bg-violet-500/15 text-violet-100"
                : "border-white/10 text-zinc-400 hover:border-violet-500/30 hover:text-white"
            }`}
          >
            All projects
          </Link>
          {projectRows.map((project) => (
            <Link
              key={project.id}
              href={`/dashboard/conversations?project=${project.id}`}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                projectId === project.id
                  ? "border-violet-500/60 bg-violet-500/15 text-violet-100"
                  : "border-white/10 text-zinc-400 hover:border-violet-500/30 hover:text-white"
              }`}
            >
              {project.title}
            </Link>
          ))}
        </div>
      ) : null}

      {result.total === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="As soon as someone chats with a published assistant, the full transcript lands here — even if they never share their details."
        />
      ) : (
        <>
          <ul className="space-y-3">
            {result.rows.map(({ conversation, projectTitle }) => (
              <li key={conversation.id}>
                <Link
                  href={`/dashboard/conversations/${conversation.id}`}
                  className="brand-card block p-5 transition hover:border-violet-500/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-sm font-semibold text-violet-200">
                        {(conversation.visitorName.trim() || "A").slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium text-white">
                            {conversation.visitorName.trim() || "Anonymous visitor"}
                          </p>
                          {conversation.visitorEmail ? (
                            <span className="truncate text-xs text-zinc-500">
                              {conversation.visitorEmail}
                            </span>
                          ) : null}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              conversation.status === "archived"
                                ? "bg-white/10 text-zinc-400"
                                : "bg-emerald-500/15 text-emerald-300"
                            }`}
                          >
                            {conversation.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-zinc-500">
                          {projectTitle} · {conversation.messageCount} message
                          {conversation.messageCount === 1 ? "" : "s"}
                          {conversation.leadId ? " · lead captured" : ""}
                        </p>
                        {conversation.lastMessagePreview ? (
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                            {conversation.lastMessagePreview}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-zinc-500">
                      {formatDateTime(conversation.lastMessageAt)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-6">
            <Pager
              page={result.page}
              total={result.total}
              basePath="/dashboard/conversations"
              query={{ project: projectId ? String(projectId) : undefined }}
              pageSize={result.pageSize}
            />
          </div>
        </>
      )}
    </div>
  );
}
