import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { MessagesSquare } from "lucide-react";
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
        eyebrow="Audience"
        title="Conversations"
        icon={<MessagesSquare className="h-5 w-5" aria-hidden="true" />}
        description="Every chat with your published assistants — including visitors who never left their details."
      />

      <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/[0.12] via-white/[0.03] to-teal-500/[0.07] p-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <span className="brand-icon-chip">
              <MessagesSquare className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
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
              {plan.hasAccess && conversationLimit !== null ? (
                <Progress
                  value={
                    conversationLimit > 0
                      ? Math.min(100, Math.round((conversationCount / conversationLimit) * 100))
                      : 100
                  }
                  className="mt-3 bg-white/10 [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-emerald-500 [&>[data-slot=progress-indicator]]:to-teal-500"
                />
              ) : null}
              <p className="mt-2 text-xs text-zinc-500">Resets on the 1st of each month.</p>
            </div>
          </div>
        </div>
        <Link
          href="/dashboard/plan"
          className="shrink-0 text-xs font-medium text-emerald-300 transition hover:text-emerald-200"
        >
          {!plan.hasAccess
            ? "See plans"
            : conversationLimit !== null && conversationCount >= conversationLimit
              ? "Upgrade plan"
              : "Manage plan"}
        </Link>
      </div>

      {projectRows.length > 1 ? (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
            Assistant
          </span>
          <Link
            href="/dashboard/conversations"
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              projectId === null
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-100"
                : "border-white/10 text-zinc-400 hover:border-emerald-500/30 hover:text-white"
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
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-100"
                  : "border-white/10 text-zinc-400 hover:border-emerald-500/30 hover:text-white"
              }`}
            >
              {project.title}
            </Link>
          ))}
        </div>
      ) : null}

      {result.total === 0 ? (
        <EmptyState
          icon={<MessagesSquare className="h-5 w-5" aria-hidden="true" />}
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
                  className="brand-card group block p-5 transition duration-300 hover:-translate-y-0.5 hover:border-emerald-500/35"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/20 text-sm font-semibold text-emerald-100">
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
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                              conversation.status === "archived"
                                ? "border-white/10 bg-white/[0.04] text-zinc-400"
                                : "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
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
                          <p className="mt-2 line-clamp-2 max-w-2xl text-xs leading-relaxed text-zinc-400">
                            {conversation.lastMessagePreview}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-zinc-500">
                      {formatDateTime(conversation.lastMessageAt)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          <div className="brand-card mt-5 overflow-hidden">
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
