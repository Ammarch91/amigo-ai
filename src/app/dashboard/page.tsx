import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import { agents, payments, projects, subscriptions } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatCard, Card, EmptyState } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { formatMoney, formatDateTime } from "@/lib/format";
import { getWorkspaceAnalytics, listConversationsForUser } from "@/lib/conversations";
import { getAssistantCount, getUserPlan } from "@/lib/plans";
import { AnalyticsBars } from "@/components/analytics-bars";

export const metadata = { title: "Dashboard" };

export default async function DashboardOverview() {
  const session = await getSession();
  const userId = session!.user.id;

  const [plan, assistantCount, projectRows, paymentRows, subRows, analytics, recentChats] =
    await Promise.all([
      getUserPlan(userId),
      getAssistantCount(userId),
      db
        .select({ project: projects, agentStatus: agents.status })
        .from(projects)
        .leftJoin(agents, eq(agents.projectId, projects.id))
        .where(eq(projects.customerId, userId))
        .orderBy(desc(projects.createdAt)),
      db
        .select()
        .from(payments)
        .where(eq(payments.userId, userId))
        .orderBy(desc(payments.createdAt)),
      db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId))
        .orderBy(desc(subscriptions.createdAt)),
      getWorkspaceAnalytics(userId),
      listConversationsForUser(userId, { pageSize: 5 }),
    ]);

  const pendingPayments = paymentRows.filter((p) =>
    ["pending", "awaiting_verification", "processing"].includes(p.status),
  );
  const nextPayment = pendingPayments[0] ?? null;
  const activeSub =
    subRows.find((s) => s.status === "active" || s.status === "trialing") ?? null;
  const trialActive = activeSub?.status === "trialing";

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${session!.user.name?.split(" ")[0] ?? "there"}`}
        description="Build AI assistants, publish them and track conversations — all from your dashboard."
        action={
          plan.hasAccess ? (
            <Link
              href="/dashboard/projects"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            >
              New assistant <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              href="/dashboard/plan"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            >
              Choose a plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Current plan"
          value={plan.hasAccess ? plan.planName : "No active plan"}
          hint={
            plan.hasAccess
              ? trialActive
                ? "Free trial active"
                : "Active subscription"
              : "Start a free trial"
          }
        />
        <StatCard
          label="Published assistants"
          value={String(assistantCount)}
          hint={
            plan.hasAccess
              ? plan.limits.maxAssistants === null
                ? "Unlimited on your plan"
                : `of ${plan.limits.maxAssistants} on ${plan.planName}`
              : "Choose a plan to publish"
          }
        />
        <StatCard
          label="Conversations"
          value={String(analytics.conversations)}
          hint={`${analytics.messages} messages`}
        />
        <StatCard label="Leads captured" value={String(analytics.leads)} />
      </div>

      {!plan.hasAccess ? (
        <div className="mt-6 brand-card flex flex-wrap items-center justify-between gap-4 border-violet-500/30 p-5">
          <div>
            <p className="text-xs uppercase tracking-wider text-violet-300">Get started</p>
            <p className="mt-1 text-sm text-zinc-300">
              Choose a plan to create assistants and start handling conversations. Free for 14
              days, then billed automatically to your saved card via Stripe.
            </p>
          </div>
          <Link
            href="/dashboard/plan"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
          >
            Choose a plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Assistant activity
          </h2>
          <Link
            href="/dashboard/conversations"
            className="text-sm text-violet-300 hover:text-violet-200"
          >
            View conversations
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Conversion"
            value={`${analytics.conversionRate}%`}
            hint={`${analytics.converted} of ${analytics.conversations} chats`}
          />
          <StatCard label="Bookings" value={String(analytics.bookings)} hint="Confirmed calls" />
          <StatCard
            label="Monthly conversations"
            value={
              plan.limits.monthlyConversations === null
                ? "Unlimited"
                : `${analytics.conversations} / ${plan.limits.monthlyConversations.toLocaleString()}`
            }
            hint="Resets on the 1st"
          />
          <StatCard
            label="Webhooks"
            value={
              plan.hasAccess
                ? plan.limits.maxWebhooks === null
                  ? "Unlimited"
                  : String(plan.limits.maxWebhooks)
                : "Not included"
            }
            hint="Per assistant"
          />
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <AnalyticsBars daily={analytics.daily} />
          <div className="brand-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Recent conversations
              </p>
              <Link
                href="/dashboard/conversations"
                className="text-xs text-violet-300 hover:text-violet-200"
              >
                View all
              </Link>
            </div>
            {recentChats.rows.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-500">
                No chats yet. Publish an assistant and conversations will appear here.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-white/5">
                {recentChats.rows.map(({ conversation, projectTitle }) => (
                  <li key={conversation.id}>
                    <Link
                      href={`/dashboard/conversations/${conversation.id}`}
                      className="flex items-start justify-between gap-3 py-2.5 transition hover:text-white"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-zinc-200">
                          {conversation.visitorName.trim() || "Anonymous visitor"}
                          <span className="text-zinc-500"> · {projectTitle}</span>
                        </span>
                        {conversation.lastMessagePreview ? (
                          <span className="mt-0.5 block truncate text-xs text-zinc-500">
                            {conversation.lastMessagePreview}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-xs text-zinc-500">
                        {formatDateTime(conversation.lastMessageAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {nextPayment && (
        <div className="mt-6 brand-card flex flex-wrap items-center justify-between gap-4 border-violet-500/30 p-5">
          <div>
            <p className="text-xs uppercase tracking-wider text-violet-300">Payment action needed</p>
            <p className="mt-1 text-sm text-zinc-300">
              {formatMoney(nextPayment.amountCents, nextPayment.currency)}
              {nextPayment.paymentReference ? ` · Ref ${nextPayment.paymentReference}` : ""} ·{" "}
              {nextPayment.status === "awaiting_verification"
                ? "evidence under review"
                : "awaiting your payment"}
            </p>
          </div>
          <Link
            href="/dashboard/payments"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
          >
            View payment details <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      <div className="mt-8">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Your assistants
            </h2>
            <Link
              href="/dashboard/projects"
              className="text-sm text-violet-300 hover:text-violet-200"
            >
              View all
            </Link>
          </div>
          <div className="mt-4">
            {projectRows.length === 0 ? (
              <EmptyState
                title="No assistants yet"
                description="Create your first AI assistant to configure its knowledge base and publish it."
                action={
                  <Link
                    href="/dashboard/projects"
                    className="inline-flex rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-sm font-medium text-white"
                  >
                    Create an assistant
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-3">
                {projectRows.slice(0, 5).map(({ project, agentStatus }) => (
                  <li key={project.id}>
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-4 transition hover:border-violet-500/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{project.title}</p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {project.description || "No description yet"}
                        </p>
                      </div>
                      <AssistantStatusBadge status={agentStatus} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
