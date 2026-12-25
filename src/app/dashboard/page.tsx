import Link from "next/link";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import { orders, payments, projects, subscriptions, invoices, supportTickets } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatCard, StatusBadge, Card, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate, formatDateTime } from "@/lib/format";
import {
  getWorkspaceAnalytics,
  listConversationsForUser,
} from "@/lib/conversations";
import { AnalyticsBars } from "@/components/analytics-bars";

export const metadata = { title: "Dashboard" };

export default async function DashboardOverview() {
  const session = await getSession();
  const userId = session!.user.id;

  const [orderRows, projectRows, paymentRows, subRows, invoiceRows, analytics, recentChats] =
    await Promise.all([
      db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt)),
      db.select().from(projects).where(eq(projects.customerId, userId)).orderBy(desc(projects.createdAt)),
      db.select().from(payments).where(eq(payments.userId, userId)).orderBy(desc(payments.createdAt)),
      db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).orderBy(desc(subscriptions.createdAt)),
      db.select().from(invoices).where(eq(invoices.userId, userId)).orderBy(desc(invoices.createdAt)),
      getWorkspaceAnalytics(userId),
      listConversationsForUser(userId, { pageSize: 5 }),
    ]);

  const activeProjects = projectRows.filter((p) => !["completed", "cancelled"].includes(p.status));
  const pendingPayments = paymentRows.filter((p) => ["pending", "awaiting_verification", "processing"].includes(p.status));
  const completed = projectRows.filter((p) => p.status === "completed");
  const activeSubs = subRows.filter((s) => s.status === "active");
  const outstanding = invoiceRows.filter((i) => ["sent", "awaiting_payment", "overdue"].includes(i.status));
  const nextPayment = pendingPayments[0] ?? null;
  const nextPaymentOrder = nextPayment?.orderId
    ? orderRows.find((o) => o.id === nextPayment.orderId) ?? null
    : null;

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${session!.user.name?.split(" ")[0] ?? "there"}`}
        description="Here is everything happening with your BotFlow AI account."
        action={
          <Link
            href="/order"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            New order <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total orders" value={String(orderRows.length)} />
        <StatCard label="Active projects" value={String(activeProjects.length)} />
        <StatCard
          label="Pending payments"
          value={String(pendingPayments.length)}
          hint={pendingPayments.length ? formatMoney(pendingPayments[0].amountCents, pendingPayments[0].currency) : undefined}
        />
        <StatCard label="Completed projects" value={String(completed.length)} />
        <StatCard label="Active subscriptions" value={String(activeSubs.length)} />
        <StatCard label="Outstanding invoices" value={String(outstanding.length)} />
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Assistant activity
          </h2>
          <Link href="/dashboard/conversations" className="text-sm text-violet-300 hover:text-violet-200">
            View conversations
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
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <AnalyticsBars daily={analytics.daily} />
          <div className="brand-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Recent conversations
              </p>
              <Link href="/dashboard/conversations" className="text-xs text-violet-300 hover:text-violet-200">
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
            href={
              nextPaymentOrder
                ? `/dashboard/orders/${nextPaymentOrder.orderNumber}`
                : "/dashboard/payments"
            }
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
          >
            View payment details <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Recent orders
            </h2>
            <Link href="/dashboard/orders" className="text-sm text-violet-300 hover:text-violet-200">
              View all
            </Link>
          </div>
          <div className="mt-4">
            {orderRows.length === 0 ? (
              <EmptyState
                title="No orders yet"
                description="Choose a service and place your first order."
                action={
                  <Link
                    href="/order"
                    className="inline-flex rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-sm font-medium text-white"
                  >
                    Order a service
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-3">
                {orderRows.slice(0, 5).map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`/dashboard/orders/${order.orderNumber}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-4 transition hover:border-violet-500/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{order.orderNumber}</p>
                        <p className="mt-0.5 text-xs text-zinc-500">{formatDate(order.createdAt)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-zinc-300">
                          {order.paymentType === "custom_quote"
                            ? "Quoted"
                            : formatMoney(order.setupAmountCents, order.currency)}
                        </span>
                        <StatusBadge status={order.status} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Active projects
            </h2>
            <Link href="/dashboard/projects" className="text-sm text-violet-300 hover:text-violet-200">
              View all
            </Link>
          </div>
          <div className="mt-4">
            {activeProjects.length === 0 ? (
              <EmptyState
                title="No active projects"
                description="Projects appear here once your order is confirmed and paid."
              />
            ) : (
              <ul className="space-y-3">
                {activeProjects.slice(0, 4).map((project) => (
                  <li key={project.id} className="rounded-xl border border-white/10 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-medium text-white">{project.title}</p>
                      <StatusBadge status={project.status} />
                    </div>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-zinc-500">
                      {project.progress}% complete
                      {project.deadline ? ` · due ${formatDate(project.deadline)}` : ""}
                    </p>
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
