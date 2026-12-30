import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bot,
  CalendarCheck,
  Inbox,
  MessagesSquare,
  TrendingUp,
  Webhook,
} from "lucide-react";
import { db } from "@/lib/db";
import { agents, payments, projects, subscriptions } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatCard, EmptyState, SectionHeader } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { formatMoney, formatDateTime } from "@/lib/format";
import { getWorkspaceAnalytics, listConversationsForUser } from "@/lib/conversations";
import { getAssistantCount, getMonthlyConversationCount, getUserPlan } from "@/lib/plans";
import { AnalyticsBars } from "@/components/analytics-bars";
import { UsageBanner } from "@/components/dashboard/usage-banner";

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

  const nextPayment = paymentRows.find((p) => p.status === "failed") ?? null;
  const conversationsThisMonth = await getMonthlyConversationCount(userId);
  const activeSub =
    subRows.find((s) => s.status === "active" || s.status === "trialing") ?? null;
  const trialActive = activeSub?.status === "trialing";

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back, ${session!.user.name?.split(" ")[0] ?? "there"}`}
        description="Build AI assistants, publish them and track conversations — all from your dashboard."
        action={
          plan.hasAccess ? (
            <Link href="/dashboard/projects" className="brand-btn-primary">
              New assistant <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link href="/dashboard/plan" className="brand-btn-primary">
              Choose a plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )
        }
      />

      <UsageBanner used={conversationsThisMonth} limit={plan.limits.monthlyConversations} />

      {!plan.hasAccess ? (
        <div className="relative mb-6 overflow-hidden rounded-2xl border border-violet-500/30 bg-gradient-to-r from-violet-600/20 via-violet-500/10 to-fuchsia-600/15 p-5 sm:p-6">
          <div
            className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-fuchsia-500/20 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="brand-eyebrow">Get started</p>
              <p className="mt-2 text-lg font-semibold text-white">
                Turn on your workspace in a couple of minutes
              </p>
              <p className="mt-1 text-sm leading-relaxed text-zinc-300">
                Choose a plan to create assistants and start handling conversations. Free for 14
                days, then billed automatically to your saved card via Stripe.
              </p>
            </div>
            <Link href="/dashboard/plan" className="brand-btn-primary">
              Choose a plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
          icon={<BadgeCheck className="h-4 w-4" aria-hidden="true" />}
          tone="violet"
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
          icon={<Bot className="h-4 w-4" aria-hidden="true" />}
          tone="fuchsia"
        />
        <StatCard
          label="Conversations"
          value={String(analytics.conversations)}
          hint={`${analytics.messages} messages`}
          icon={<MessagesSquare className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />
        <StatCard
          label="Leads captured"
          value={String(analytics.leads)}
          hint="Across all assistants"
          icon={<Inbox className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
      </div>

      {nextPayment && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300">
              Payment failed
            </p>
            <p className="mt-1.5 text-sm text-zinc-200">
              {formatMoney(nextPayment.amountCents, nextPayment.currency)}
              {nextPayment.paymentReference ? ` · Ref ${nextPayment.paymentReference}` : ""} · update
              your card so Stripe can retry the charge.
            </p>
          </div>
          <Link href="/dashboard/payment-method" className="brand-btn-primary">
            Update payment method <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      <section className="mt-9">
        <SectionHeader
          title="Assistant activity"
          description="How your assistants are performing across conversations, leads and bookings."
          action={
            <Link
              href="/dashboard/conversations"
              className="inline-flex items-center gap-1.5 text-sm text-violet-300 transition hover:text-violet-200"
            >
              View conversations <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Conversion"
            value={`${analytics.conversionRate}%`}
            hint={`${analytics.converted} of ${analytics.conversations} chats`}
            icon={<TrendingUp className="h-4 w-4" aria-hidden="true" />}
            tone="emerald"
          />
          <StatCard
            label="Bookings"
            value={String(analytics.bookings)}
            hint="Confirmed calls"
            icon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />}
            tone="violet"
          />
          <StatCard
            label="Monthly conversations"
            value={
              plan.limits.monthlyConversations === null
                ? "Unlimited"
                : `${analytics.conversations} / ${plan.limits.monthlyConversations.toLocaleString()}`
            }
            hint="Resets on the 1st"
            icon={<BarChart3 className="h-4 w-4" aria-hidden="true" />}
            tone="amber"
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
            icon={<Webhook className="h-4 w-4" aria-hidden="true" />}
            tone="fuchsia"
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <AnalyticsBars daily={analytics.daily} />

          <div className="brand-card p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Recent conversations
              </p>
              <Link
                href="/dashboard/conversations"
                className="text-xs text-violet-300 transition hover:text-violet-200"
              >
                View all
              </Link>
            </div>
            {recentChats.rows.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-white/10 px-4 py-6 text-center">
                <p className="text-sm text-zinc-400">No chats yet.</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Publish an assistant and conversations will appear here.
                </p>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-white/[0.06]">
                {recentChats.rows.map(({ conversation, projectTitle }) => (
                  <li key={conversation.id}>
                    <Link
                      href={`/dashboard/conversations/${conversation.id}`}
                      className="group flex items-start gap-3 py-3 transition"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-xs font-semibold text-violet-200">
                        {(conversation.visitorName.trim() || "A").slice(0, 1).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm text-zinc-100 transition group-hover:text-white">
                            {conversation.visitorName.trim() || "Anonymous visitor"}
                            <span className="text-zinc-500"> · {projectTitle}</span>
                          </span>
                          <span className="shrink-0 text-[11px] text-zinc-500">
                            {formatDateTime(conversation.lastMessageAt)}
                          </span>
                        </span>
                        {conversation.lastMessagePreview ? (
                          <span className="mt-0.5 block truncate text-xs text-zinc-500">
                            {conversation.lastMessagePreview}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="mt-9">
        <SectionHeader
          title="Your assistants"
          description="Jump back into any assistant to edit its knowledge, integrations or public link."
          action={
            projectRows.length > 0 ? (
              <Link
                href="/dashboard/projects"
                className="inline-flex items-center gap-1.5 text-sm text-violet-300 transition hover:text-violet-200"
              >
                View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : undefined
          }
        />
        {projectRows.length === 0 ? (
          <EmptyState
            icon={<Bot className="h-5 w-5" aria-hidden="true" />}
            title="No assistants yet"
            description="Create your first AI assistant to configure its knowledge base and publish it."
            action={
              <Link href="/dashboard/projects" className="brand-btn-primary">
                Create an assistant
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {projectRows.slice(0, 6).map(({ project, agentStatus }) => (
              <Link
                key={project.id}
                href={`/dashboard/projects/${project.id}`}
                className="brand-card group flex items-start gap-4 p-5 transition duration-300 hover:-translate-y-0.5 hover:border-violet-500/35"
              >
                <span className="brand-icon-chip">
                  <Bot className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="truncate text-sm font-medium text-white">{project.title}</p>
                    <AssistantStatusBadge status={agentStatus} />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                    {project.description || "No description yet — open to configure this assistant."}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-violet-300 transition group-hover:text-violet-200">
                    Open assistant
                    <ArrowRight
                      className="h-3.5 w-3.5 transition group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
