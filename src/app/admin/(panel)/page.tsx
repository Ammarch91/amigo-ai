import Link from "next/link";
import { count, desc, eq, gte, lte, sql, sum, and } from "drizzle-orm";
import { TrendingDown, TrendingUp } from "lucide-react";
import { db } from "@/lib/db";
import {
  agents,
  payments,
  projects,
  subscriptions,
  user as users,
  invoices,
  pricingPackages,
} from "@/lib/schema";
import { PageHeader, StatCard, StatusBadge, Card } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { formatMoney, formatDate } from "@/lib/format";
import { revenueByPeriod } from "@/lib/revenue";
import { RevenueAreaChart } from "@/components/admin/charts";
import { RevenueDateRangeFilter } from "@/components/admin/revenue-date-range-filter";

export const metadata = { title: "Admin dashboard" };

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DATE_PARAM_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

type SeriesPoint = { key: string; label: string; fullLabel: string };

function fillSeries(points: SeriesPoint[], rows: { label: string; amountCents: number }[]) {
  const byKey = new Map(rows.map((row) => [row.label, row.amountCents]));
  return points.map((point) => ({
    label: point.label,
    fullLabel: point.fullLabel,
    amountCents: byKey.get(point.key) ?? 0,
  }));
}

function parseDateParam(value: string | undefined, endOfDay: boolean) {
  if (!value || !DATE_PARAM_RE.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = endOfDay
    ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999))
    : new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function dateParamValue(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
    date.getUTCDate(),
  ).padStart(2, "0")}`;
}

const rangeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();
  const startOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1));
  const startOfYear = new Date(Date.UTC(currentYear, 0, 1));

  const defaultFromDate = new Date(Date.UTC(currentYear, currentMonth - 11, 1));
  const defaultToDate = new Date(
    Date.UTC(currentYear, currentMonth, now.getUTCDate(), 23, 59, 59, 999),
  );
  const requestedFrom = parseDateParam(params.from, false);
  const requestedTo = parseDateParam(params.to, true);
  let rangeFrom = defaultFromDate;
  let rangeTo = defaultToDate;
  if (requestedFrom && requestedTo && requestedFrom <= requestedTo) {
    rangeFrom = requestedFrom;
    rangeTo = requestedTo;
  }

  const startDayUTC = Date.UTC(
    rangeFrom.getUTCFullYear(),
    rangeFrom.getUTCMonth(),
    rangeFrom.getUTCDate(),
  );
  const endDayUTC = Date.UTC(
    rangeTo.getUTCFullYear(),
    rangeTo.getUTCMonth(),
    rangeTo.getUTCDate(),
  );
  const rangeDays = Math.max(1, Math.round((endDayUTC - startDayUTC) / DAY_MS) + 1);
  const granularity: "day" | "month" = rangeDays <= 45 ? "day" : "month";

  let trendPoints: SeriesPoint[];
  if (granularity === "day") {
    trendPoints = Array.from({ length: rangeDays }, (_, index) => {
      const date = new Date(startDayUTC + index * DAY_MS);
      const year = date.getUTCFullYear();
      const month = date.getUTCMonth();
      const day = date.getUTCDate();
      return {
        key: `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        label: `${day} ${MONTH_SHORT[month]}`,
        fullLabel: `${day} ${MONTH_LONG[month]} ${year}`,
      };
    });
  } else {
    const startYear = rangeFrom.getUTCFullYear();
    const startMonth = rangeFrom.getUTCMonth();
    const endYear = rangeTo.getUTCFullYear();
    const endMonth = rangeTo.getUTCMonth();
    const monthCount = (endYear - startYear) * 12 + (endMonth - startMonth) + 1;
    const multiYear = startYear !== endYear;
    trendPoints = Array.from({ length: monthCount }, (_, index) => {
      const date = new Date(Date.UTC(startYear, startMonth + index, 1));
      const year = date.getUTCFullYear();
      const month = date.getUTCMonth();
      return {
        key: `${year}-${String(month + 1).padStart(2, "0")}`,
        label: multiYear ? `${MONTH_SHORT[month]} '${String(year).slice(2)}` : MONTH_SHORT[month],
        fullLabel: `${MONTH_LONG[month]} ${year}`,
      };
    });
  }

  const previousFrom = new Date(startDayUTC - rangeDays * DAY_MS);
  const previousTo = new Date(startDayUTC - 1);

  const yearlyStartYear = currentYear - 4;
  const yearlyPoints: SeriesPoint[] = Array.from({ length: 5 }, (_, index) => {
    const year = yearlyStartYear + index;
    return { key: String(year), label: String(year), fullLabel: `Year ${year}` };
  });

  const [
    totalRevenueRow,
    monthRevenueRow,
    yearRevenueRow,
    customerCountRow,
    newCustomerRow,
    assistantTotalRow,
    publishedAssistantsRow,
    activeSubsRow,
    pendingPaymentsRow,
    outstandingRow,
    latestSubscriptions,
    latestPayments,
    latestCustomers,
    latestProjects,
    trendRows,
    previousTrendRow,
    yearlyRows,
  ] = await Promise.all([
    db.select({ v: sum(payments.amountCents) }).from(payments).where(eq(payments.status, "paid")),
    db.select({ v: sum(payments.amountCents) }).from(payments).where(and(eq(payments.status, "paid"), gte(payments.paidAt, startOfMonth))),
    db.select({ v: sum(payments.amountCents) }).from(payments).where(and(eq(payments.status, "paid"), gte(payments.paidAt, startOfYear))),
    db.select({ v: count() }).from(users).where(eq(users.role, "customer")),
    db.select({ v: count() }).from(users).where(and(eq(users.role, "customer"), gte(users.createdAt, startOfMonth))),
    db.select({ v: count() }).from(projects),
    db.select({ v: count() }).from(agents).where(eq(agents.status, "ready")),
    db.select({ v: count() }).from(subscriptions).where(eq(subscriptions.status, "active")),
    db.select({ v: sum(payments.amountCents), c: count() }).from(payments).where(sql`${payments.status} in ('pending','awaiting_verification','processing')`),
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
    db
      .select({ project: projects, agentStatus: agents.status, customerName: users.name })
      .from(projects)
      .leftJoin(agents, eq(agents.projectId, projects.id))
      .leftJoin(users, eq(projects.customerId, users.id))
      .orderBy(desc(projects.createdAt))
      .limit(5),
    revenueByPeriod(rangeFrom, rangeTo, granularity),
    db
      .select({ v: sum(payments.amountCents) })
      .from(payments)
      .where(
        and(
          eq(payments.status, "paid"),
          gte(payments.paidAt, previousFrom),
          lte(payments.paidAt, previousTo),
        ),
      ),
    revenueByPeriod(
      new Date(Date.UTC(yearlyStartYear, 0, 1)),
      new Date(Date.UTC(currentYear, 11, 31, 23, 59, 59)),
      "year",
    ),
  ]);

  const totalRevenue = Number(totalRevenueRow[0]?.v ?? 0);
  const monthRevenue = Number(monthRevenueRow[0]?.v ?? 0);
  const yearRevenue = Number(yearRevenueRow[0]?.v ?? 0);
  const pendingAmount = Number(pendingPaymentsRow[0]?.v ?? 0);
  const outstanding = Number(outstandingRow[0]?.v ?? 0);

  const trendSeries = fillSeries(trendPoints, trendRows);
  const yearlySeries = fillSeries(yearlyPoints, yearlyRows);
  const trendTotal = trendSeries.reduce((total, point) => total + point.amountCents, 0);
  const previousTrendTotal = Number(previousTrendRow[0]?.v ?? 0);
  const trendDelta =
    previousTrendTotal > 0
      ? ((trendTotal - previousTrendTotal) / previousTrendTotal) * 100
      : null;
  const yearlyTotal = yearlySeries.reduce((total, point) => total + point.amountCents, 0);

  const rangeLabel = `${rangeFormatter.format(rangeFrom)} – ${rangeFormatter.format(rangeTo)}`;
  const trendTitle = granularity === "day" ? "Daily revenue" : "Monthly revenue";

  const monthlyProjected = await db
    .select({ v: sum(subscriptions.amountCents) })
    .from(subscriptions)
    .where(eq(subscriptions.status, "active"));

  return (
    <div>
      <PageHeader
        title="Business dashboard"
        description="Live figures from your database. Only verified payments count as revenue."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total revenue (verified)" value={formatMoney(totalRevenue)} />
        <StatCard label="Revenue this month" value={formatMoney(monthRevenue)} />
        <StatCard label="Revenue this year" value={formatMoney(yearRevenue)} />
        <StatCard label="Total customers" value={String(customerCountRow[0]?.v ?? 0)} hint={`${newCustomerRow[0]?.v ?? 0} new this month`} />
        <StatCard label="Pending payments" value={String(pendingPaymentsRow[0]?.c ?? 0)} hint={`${formatMoney(pendingAmount)} awaiting`} />
        <StatCard label="AI assistants" value={String(assistantTotalRow[0]?.v ?? 0)} hint={`${publishedAssistantsRow[0]?.v ?? 0} published`} />
        <StatCard label="Active subscriptions" value={String(activeSubsRow[0]?.v ?? 0)} hint={`${formatMoney(Number(monthlyProjected[0]?.v ?? 0))} projected per period`} />
        <StatCard label="Outstanding invoices" value={formatMoney(outstanding)} hint="Not counted as revenue" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">{trendTitle}</h2>
            <p className="mt-1 text-xs text-zinc-500">
              {rangeLabel} · {granularity === "day" ? "by day" : "by month"} · verified payments
            </p>
          </div>

          <div className="mt-4">
            <RevenueDateRangeFilter
              key={`${dateParamValue(rangeFrom)}:${dateParamValue(rangeTo)}`}
              from={dateParamValue(rangeFrom)}
              to={dateParamValue(rangeTo)}
            />
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-3">
            <p className="text-3xl font-semibold tracking-tight text-white">{formatMoney(trendTotal)}</p>
            {trendDelta === null ? (
              <span className="inline-flex items-center rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-zinc-400">
                {previousTrendTotal > 0 ? "No change" : "No previous revenue"}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  trendDelta >= 0
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-red-500/15 text-red-300"
                }`}
              >
                {trendDelta >= 0 ? (
                  <TrendingUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-3 w-3" aria-hidden="true" />
                )}
                {trendDelta >= 0 ? "+" : ""}
                {trendDelta.toFixed(1)}% vs previous period
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Previous {rangeDays}-day period: {formatMoney(previousTrendTotal)}
          </p>

          <div className="mt-5">
            <RevenueAreaChart data={trendSeries} height={300} />
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Yearly revenue</h2>
            <p className="mt-1 text-xs text-zinc-500">Last 5 years · verified payments</p>
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <p className="text-3xl font-semibold tracking-tight text-white">{formatMoney(yearlyTotal)}</p>
            <span className="pb-1 text-xs text-zinc-500">total since {yearlyStartYear}</span>
          </div>
          <div className="mt-5">
            <RevenueAreaChart data={yearlySeries} height={300} color="#e879f9" />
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
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Recent assistants</h2>
            <Link href="/admin/projects" className="text-sm text-violet-300 hover:text-violet-200">View all</Link>
          </div>
          <ul className="mt-4 space-y-3">
            {latestProjects.map(({ project, agentStatus, customerName }) => (
              <li key={project.id}>
                <Link href={`/admin/projects/${project.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3.5 transition hover:border-violet-500/40">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{project.title}</p>
                    <p className="mt-0.5 truncate text-xs text-zinc-500">
                      {customerName ?? "Account removed"} · {formatDate(project.createdAt)}
                    </p>
                  </div>
                  <AssistantStatusBadge status={agentStatus} />
                </Link>
              </li>
            ))}
            {latestProjects.length === 0 && <p className="text-sm text-zinc-500">No assistants yet.</p>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
