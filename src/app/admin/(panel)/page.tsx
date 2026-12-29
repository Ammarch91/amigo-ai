import Link from "next/link";
import { count, desc, eq, gte, sql, sum, isNull, and } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  orders,
  payments,
  projects,
  subscriptions,
  user as users,
  invoices,
  notifications,
  pricingPackages,
} from "@/lib/schema";
import { PageHeader, StatCard, StatusBadge, Card } from "@/components/ui-blocks";
import { formatMoney, formatDate, formatDateTime } from "@/lib/format";
import { revenueByPeriod, revenueByService, revenueByPaymentType } from "@/lib/revenue";
import { RevenueBarChart, CategoryPieChart, pieColors } from "@/components/admin/charts";

export const metadata = { title: "Admin overview" };

export default async function AdminOverviewPage() {
  const now = new Date();
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));

  const [
    totalRevenueRow,
    monthRevenueRow,
    yearRevenueRow,
    customerCountRow,
    newCustomerRow,
    orderCountRow,
    pendingOrdersRow,
    paidOrdersRow,
    activeProjectsRow,
    completedProjectsRow,
    activeSubsRow,
    pendingPaymentsRow,
    failedPaymentsRow,
    refundedRow,
    outstandingRow,
    latestSubscriptions,
    latestPayments,
    latestCustomers,
    latestProjects,
    adminNotifications,
    monthlySeries,
    yearlySeries,
    byService,
    byType,
  ] = await Promise.all([
    db.select({ v: sum(payments.amountCents) }).from(payments).where(eq(payments.status, "paid")),
    db.select({ v: sum(payments.amountCents) }).from(payments).where(and(eq(payments.status, "paid"), gte(payments.paidAt, startOfMonth))),
    db.select({ v: sum(payments.amountCents) }).from(payments).where(and(eq(payments.status, "paid"), gte(payments.paidAt, startOfYear))),
    db.select({ v: count() }).from(users).where(eq(users.role, "customer")),
    db.select({ v: count() }).from(users).where(and(eq(users.role, "customer"), gte(users.createdAt, startOfMonth))),
    db.select({ v: count() }).from(orders),
    db.select({ v: count() }).from(orders).where(sql`${orders.status} in ('new','under_review','awaiting_payment')`),
    db.select({ v: count() }).from(orders).where(eq(orders.status, "paid")),
    db.select({ v: count() }).from(projects).where(sql`${projects.status} not in ('completed','cancelled')`),
    db.select({ v: count() }).from(projects).where(eq(projects.status, "completed")),
    db.select({ v: count() }).from(subscriptions).where(eq(subscriptions.status, "active")),
    db.select({ v: sum(payments.amountCents), c: count() }).from(payments).where(sql`${payments.status} in ('pending','awaiting_verification','processing')`),
    db.select({ v: count() }).from(payments).where(eq(payments.status, "failed")),
    db.select({ v: sum(payments.amountCents) }).from(payments).where(eq(payments.status, "refunded")),
    db.select({ v: sum(invoices.totalCents) }).from(invoices).where(sql`${invoices.status} in ('sent','awaiting_payment','overdue')`),
    db
      .select({
        subscription: subscriptions,
        customerName: users.name,
        packageName: pricingPackages.name,
      })
      .from(subscriptions)
      .leftJoin(users, eq(subscriptions.userId, users.id))
      .leftJoin(pricingPackages, eq(subscriptions.packageId, pricingPackages.id))
      .orderBy(desc(subscriptions.createdAt))
      .limit(6),
    db.select({ payment: payments, customerName: users.name }).from(payments).leftJoin(users, eq(payments.userId, users.id)).orderBy(desc(payments.createdAt)).limit(6),
    db.select().from(users).where(eq(users.role, "customer")).orderBy(desc(users.createdAt)).limit(5),
    db.select().from(projects).orderBy(desc(projects.createdAt)).limit(5),
    db.select().from(notifications).where(and(eq(notifications.audience, "admin"), isNull(notifications.readAt))).orderBy(desc(notifications.createdAt)).limit(6),
    revenueByPeriod(new Date(now.getUTCFullYear(), now.getUTCMonth() - 11, 1), new Date(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59), "month"),
    revenueByPeriod(new Date(now.getUTCFullYear() - 4, 0, 1), new Date(now.getUTCFullYear(), 11, 31, 23, 59, 59), "year"),
    revenueByService(),
    revenueByPaymentType(),
  ]);

  const totalRevenue = Number(totalRevenueRow[0]?.v ?? 0);
  const monthRevenue = Number(monthRevenueRow[0]?.v ?? 0);
  const yearRevenue = Number(yearRevenueRow[0]?.v ?? 0);
  const pendingAmount = Number(pendingPaymentsRow[0]?.v ?? 0);
  const refunded = Number(refundedRow[0]?.v ?? 0);
  const outstanding = Number(outstandingRow[0]?.v ?? 0);
  const recurringCollected = byType.find((t) => t.paymentType === "recurring")
    ? Number(byType.find((t) => t.paymentType === "recurring")!.amountCents)
    : 0;
  const oneTimeCollected = byType.find((t) => t.paymentType === "one_time")
    ? Number(byType.find((t) => t.paymentType === "one_time")!.amountCents)
    : 0;

  const monthlyProjected = await db
    .select({ v: sum(subscriptions.amountCents) })
    .from(subscriptions)
    .where(eq(subscriptions.status, "active"));

  return (
    <div>
      <PageHeader
        title="Business overview"
        description="Live figures from your database. Only verified payments count as revenue."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total revenue (verified)" value={formatMoney(totalRevenue)} />
        <StatCard label="Revenue this month" value={formatMoney(monthRevenue)} />
        <StatCard label="Revenue this year" value={formatMoney(yearRevenue)} />
        <StatCard label="Refunded" value={formatMoney(refunded)} />
        <StatCard label="Total customers" value={String(customerCountRow[0]?.v ?? 0)} hint={`${newCustomerRow[0]?.v ?? 0} new this month`} />
        <StatCard label="Total orders" value={String(orderCountRow[0]?.v ?? 0)} />
        <StatCard label="Pending orders" value={String(pendingOrdersRow[0]?.v ?? 0)} hint={`${paidOrdersRow[0]?.v ?? 0} paid`} />
        <StatCard label="Pending payments" value={String(pendingPaymentsRow[0]?.c ?? 0)} hint={`${formatMoney(pendingAmount)} awaiting`} />
        <StatCard label="Active projects" value={String(activeProjectsRow[0]?.v ?? 0)} hint={`${completedProjectsRow[0]?.v ?? 0} completed`} />
        <StatCard label="Active subscriptions" value={String(activeSubsRow[0]?.v ?? 0)} hint={`${formatMoney(Number(monthlyProjected[0]?.v ?? 0))} projected per period`} />
        <StatCard label="Failed payments" value={String(failedPaymentsRow[0]?.v ?? 0)} />
        <StatCard label="Outstanding invoices" value={formatMoney(outstanding)} hint="Not counted as revenue" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Monthly revenue</h2>
            <span className="text-xs text-zinc-500">Last 12 months · verified</span>
          </div>
          <div className="mt-4">
            <RevenueBarChart data={monthlySeries} />
          </div>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Revenue by service</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <CategoryPieChart
              data={byService.length ? byService.map((s) => ({ name: s.service ?? "Other", value: Number(s.amountCents) })) : [{ name: "No revenue yet", value: 0 }]}
            />
            <div className="space-y-2.5 text-sm">
              {byService.map((s, i) => (
                <div key={s.service ?? i} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-zinc-300">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: pieColors[i % pieColors.length] }} />
                    {s.service ?? "Unassigned"}
                  </span>
                  <span className="text-zinc-400">{formatMoney(Number(s.amountCents))}</span>
                </div>
              ))}
              {byService.length === 0 && <p className="text-zinc-500">No verified revenue yet.</p>}
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">One-time vs recurring collected</h2>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/10 p-4">
              <p className="text-xs uppercase tracking-wider text-zinc-500">One-time collected</p>
              <p className="mt-2 text-2xl font-semibold text-white">{formatMoney(oneTimeCollected)}</p>
            </div>
            <div className="rounded-xl border border-white/10 p-4">
              <p className="text-xs uppercase tracking-wider text-zinc-500">Recurring collected</p>
              <p className="mt-2 text-2xl font-semibold text-white">{formatMoney(recurringCollected)}</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-zinc-500">
            Projected recurring revenue ({formatMoney(Number(monthlyProjected[0]?.v ?? 0))}) is not counted as collected.
          </p>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Yearly revenue</h2>
          <div className="mt-4">
            <RevenueBarChart data={yearlySeries} height={220} />
          </div>
        </Card>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Latest subscriptions</h2>
            <Link href="/admin/subscriptions" className="text-sm text-violet-300 hover:text-violet-200">View all</Link>
          </div>
          <ul className="mt-4 space-y-3">
            {latestSubscriptions.map(({ subscription, customerName, packageName }) => (
              <li key={subscription.id}>
                <Link href="/admin/subscriptions" className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3.5 transition hover:border-violet-500/40">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{subscription.subscriptionNumber} · {customerName ?? "Customer"}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">{packageName ?? "Plan"} · {formatDate(subscription.createdAt)}</p>
                  </div>
                  <StatusBadge status={subscription.status} />
                </Link>
              </li>
            ))}
            {latestSubscriptions.length === 0 && <p className="text-sm text-zinc-500">No subscriptions yet.</p>}
          </ul>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Latest payments</h2>
            <Link href="/admin/payments" className="text-sm text-violet-300 hover:text-violet-200">View all</Link>
          </div>
          <ul className="mt-4 space-y-3">
            {latestPayments.map(({ payment }) => (
              <li key={payment.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{payment.transactionId}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {payment.paymentType} · {formatDate(payment.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-zinc-200">{formatMoney(payment.amountCents, payment.currency)}</span>
                  <StatusBadge status={payment.status} />
                </div>
              </li>
            ))}
            {latestPayments.length === 0 && <p className="text-sm text-zinc-500">No payments recorded yet.</p>}
          </ul>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Pending actions</h2>
            <Link href="/admin/notifications" className="text-sm text-violet-300 hover:text-violet-200">Notifications</Link>
          </div>
          <ul className="mt-4 space-y-3">
            {adminNotifications.map((n) => (
              <li key={n.id} className="rounded-xl border border-white/10 p-3.5">
                <Link href={n.link ?? "/admin"} className="block">
                  <p className="text-sm font-medium text-white">{n.title}</p>
                  <p className="mt-0.5 text-xs text-zinc-400">{n.body}</p>
                  <p className="mt-1 text-xs text-zinc-600">{formatDateTime(n.createdAt)}</p>
                </Link>
              </li>
            ))}
            {adminNotifications.length === 0 && <p className="text-sm text-zinc-500">Nothing pending.</p>}
          </ul>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Recent customers</h2>
            <Link href="/admin/customers" className="text-sm text-violet-300 hover:text-violet-200">View all</Link>
          </div>
          <ul className="mt-4 space-y-3">
            {latestCustomers.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{c.name}</p>
                  <p className="truncate text-xs text-zinc-500">{c.email}</p>
                </div>
                <span className="text-xs text-zinc-500">{formatDate(c.createdAt)}</span>
              </li>
            ))}
            {latestCustomers.length === 0 && <p className="text-sm text-zinc-500">No customers yet.</p>}
          </ul>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Recent projects</h2>
            <Link href="/admin/projects" className="text-sm text-violet-300 hover:text-violet-200">View all</Link>
          </div>
          <ul className="mt-4 space-y-3">
            {latestProjects.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/projects/${p.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3.5 transition hover:border-violet-500/40">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{p.title}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">{p.progress}% · {formatDate(p.createdAt)}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </Link>
              </li>
            ))}
            {latestProjects.length === 0 && <p className="text-sm text-zinc-500">No projects yet.</p>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
