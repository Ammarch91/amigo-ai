import Link from "next/link";
import { and, count, desc, eq, gte, lt, lte, sql, sum } from "drizzle-orm";
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  LayoutDashboard,
  LineChart,
  Percent,
  PieChart,
  Receipt,
  Repeat,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { db } from "@/lib/db";
import {
  agents,
  bookings,
  conversations,
  leads,
  payments,
  pricingPackages,
  projects,
  subscriptions,
  user as users,
  invoices,
} from "@/lib/schema";
import { PageHeader, StatCard, StatusBadge, Card, SectionHeader } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { formatMoney, formatDate } from "@/lib/format";
import { revenueByPeriod, revenueByPlan } from "@/lib/revenue";
import { CategoryPieChart, RevenueAreaChart, pieColors } from "@/components/admin/charts";
import { RevenueDateRangeFilter } from "@/components/admin/revenue-date-range-filter";
import { RevenueViewFilter } from "@/components/admin/revenue-view-filter";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { getSession } from "@/lib/session";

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

const PAYMENT_BUCKETS = [
  { key: "paid", label: "Paid", statuses: ["paid"], bar: "bg-green-500", dot: "bg-green-400" },
  {
    key: "pending",
    label: "Pending",
    statuses: ["pending", "awaiting_verification", "processing"],
    bar: "bg-amber-500",
    dot: "bg-amber-400",
  },
  { key: "failed", label: "Failed", statuses: ["failed"], bar: "bg-red-500", dot: "bg-red-400" },
  {
    key: "refunded",
    label: "Refunded",
    statuses: ["refunded", "partially_refunded"],
    bar: "bg-zinc-500",
    dot: "bg-zinc-400",
  },
] as const;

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

function percent(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((part / total) * 100)));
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
  searchParams: Promise<{ view?: string; from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const adminName = session?.user?.name?.trim() || "Admin";
  const welcomeName = adminName.split(/\s+/)[0] || "Admin";
  const view: "monthly" | "yearly" = params.view === "yearly" ? "yearly" : "monthly";
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();
  const startOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1));
  const startOfPrevMonth = new Date(Date.UTC(currentYear, currentMonth - 1, 1));
  const startOfYear = new Date(Date.UTC(currentYear, 0, 1));
  const trailingStart = new Date(now.getTime() - 30 * DAY_MS);
  const priorTrailingStart = new Date(trailingStart.getTime() - 30 * DAY_MS);

  const defaultFromDate =
    view === "yearly"
      ? new Date(Date.UTC(currentYear - 4, 0, 1))
      : new Date(Date.UTC(currentYear, currentMonth - 11, 1));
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

  let trendPoints: SeriesPoint[];
  if (view === "yearly") {
    const startYear = rangeFrom.getUTCFullYear();
    const endYear = rangeTo.getUTCFullYear();
    trendPoints = Array.from({ length: endYear - startYear + 1 }, (_, index) => {
      const year = startYear + index;
      return { key: String(year), label: String(year), fullLabel: `Year ${year}` };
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

  const growthMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(currentYear, currentMonth - (5 - index), 1));
    const month = date.getUTCMonth();
    return {
      key: `${date.getUTCFullYear()}-${String(month + 1).padStart(2, "0")}`,
      label: MONTH_SHORT[month],
    };
  });
  const growthStart = new Date(Date.UTC(currentYear, currentMonth - 5, 1));

  const [
    totalRevenueRow,
    monthRevenueRow,
    previousMonthRevenueRow,
    yearRevenueRow,
    customerCountRow,
    newCustomerRow,
    activeSubsRow,
    pendingPaymentsRow,
    outstandingRow,
    payingCustomersRow,
    mrrRow,
    revenueByPlanRows,
    paymentStatusRows,
    conversationTotalsRow,
    leadTotalsRow,
    bookingTotalsRow,
    topCustomersRows,
    customerGrowthRows,
    latestSubscriptions,
    latestPayments,
    latestCustomers,
    latestProjects,
    trendRows,
    previousTrendRow,
    verifiedCustomersRow,
    subscriptionAddedRow,
    trailingRevenueRow,
    priorTrailingRevenueRow,
  ] = await Promise.all([
    db.select({ v: sum(payments.amountCents) }).from(payments).where(eq(payments.status, "paid")),
    db
      .select({ v: sum(payments.amountCents) })
      .from(payments)
      .where(and(eq(payments.status, "paid"), gte(payments.paidAt, startOfMonth))),
    db
      .select({ v: sum(payments.amountCents) })
      .from(payments)
      .where(
        and(
          eq(payments.status, "paid"),
          gte(payments.paidAt, startOfPrevMonth),
          lt(payments.paidAt, startOfMonth),
        ),
      ),
    db
      .select({ v: sum(payments.amountCents) })
      .from(payments)
      .where(and(eq(payments.status, "paid"), gte(payments.paidAt, startOfYear))),
    db.select({ v: count() }).from(users).where(eq(users.role, "customer")),
    db
      .select({ v: count() })
      .from(users)
      .where(and(eq(users.role, "customer"), gte(users.createdAt, startOfMonth))),
    db.select({ v: count() }).from(subscriptions).where(eq(subscriptions.status, "active")),
    db
      .select({ v: sum(payments.amountCents), c: count() })
      .from(payments)
      .where(sql`${payments.status} in ('pending','awaiting_verification','processing')`),
    db
      .select({ v: sum(invoices.totalCents) })
      .from(invoices)
      .where(sql`${invoices.status} in ('sent','awaiting_payment','overdue')`),
    db
      .select({ v: sql<string>`count(distinct ${payments.userId})` })
      .from(payments)
      .where(eq(payments.status, "paid")),
    db
      .select({
        mrr: sql<string>`coalesce(sum(case when ${subscriptions.billingInterval} = 'year' then ${subscriptions.amountCents} / 12.0 else ${subscriptions.amountCents} end), 0)`,
      })
      .from(subscriptions)
      .where(eq(subscriptions.status, "active")),
    revenueByPlan(),
    db
      .select({
        status: payments.status,
        c: count(),
        v: sum(payments.amountCents),
      })
      .from(payments)
      .groupBy(payments.status),
    db
      .select({
        total: count(),
        thisMonth: sql<string>`count(*) filter (where ${conversations.createdAt} >= ${startOfMonth})`,
      })
      .from(conversations),
    db
      .select({
        total: count(),
        thisMonth: sql<string>`count(*) filter (where ${leads.createdAt} >= ${startOfMonth})`,
      })
      .from(leads),
    db
      .select({
        total: sql<string>`count(*) filter (where ${bookings.status} = 'confirmed')`,
        thisMonth: sql<string>`count(*) filter (where ${bookings.status} = 'confirmed' and ${bookings.createdAt} >= ${startOfMonth})`,
      })
      .from(bookings),
    db
      .select({
        userId: payments.userId,
        name: users.name,
        email: users.email,
        total: sum(payments.amountCents),
        paymentsCount: count(),
      })
      .from(payments)
      .innerJoin(users, eq(payments.userId, users.id))
      .where(eq(payments.status, "paid"))
      .groupBy(payments.userId, users.name, users.email)
      .orderBy(desc(sql`sum(${payments.amountCents})`))
      .limit(5),
    db
      .select({
        key: sql<string>`to_char(${users.createdAt} at time zone 'UTC', 'YYYY-MM')`,
        c: count(),
      })
      .from(users)
      .where(and(eq(users.role, "customer"), gte(users.createdAt, growthStart)))
      .groupBy(sql`to_char(${users.createdAt} at time zone 'UTC', 'YYYY-MM')`),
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
    db
      .select({ payment: payments, customerName: users.name })
      .from(payments)
      .leftJoin(users, eq(payments.userId, users.id))
      .orderBy(desc(payments.createdAt))
      .limit(6),
    db.select().from(users).where(eq(users.role, "customer")).orderBy(desc(users.createdAt)).limit(5),
    db
      .select({ project: projects, agentStatus: agents.status, customerName: users.name })
      .from(projects)
      .leftJoin(agents, eq(agents.projectId, projects.id))
      .leftJoin(users, eq(projects.customerId, users.id))
      .orderBy(desc(projects.createdAt))
      .limit(5),
    revenueByPeriod(rangeFrom, rangeTo, view === "yearly" ? "year" : "month"),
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
    db
      .select({ v: count() })
      .from(users)
      .where(and(eq(users.role, "customer"), eq(users.emailVerified, true))),
    db
      .select({
        c: count(),
        v: sql<string>`coalesce(sum(case when ${subscriptions.billingInterval} = 'year' then ${subscriptions.amountCents} / 12.0 else ${subscriptions.amountCents} end), 0)`,
      })
      .from(subscriptions)
      .where(and(eq(subscriptions.status, "active"), gte(subscriptions.createdAt, startOfMonth))),
    db
      .select({ v: sum(payments.amountCents) })
      .from(payments)
      .where(and(eq(payments.status, "paid"), gte(payments.paidAt, trailingStart), lte(payments.paidAt, now))),
    db
      .select({ v: sum(payments.amountCents) })
      .from(payments)
      .where(
        and(
          eq(payments.status, "paid"),
          gte(payments.paidAt, priorTrailingStart),
          lt(payments.paidAt, trailingStart),
        ),
      ),
  ]);

  const totalRevenue = Number(totalRevenueRow[0]?.v ?? 0);
  const monthRevenue = Number(monthRevenueRow[0]?.v ?? 0);
  const previousMonthRevenue = Number(previousMonthRevenueRow[0]?.v ?? 0);
  const yearRevenue = Number(yearRevenueRow[0]?.v ?? 0);
  const pendingAmount = Number(pendingPaymentsRow[0]?.v ?? 0);
  const outstanding = Number(outstandingRow[0]?.v ?? 0);
  const payingCustomers = Number(payingCustomersRow[0]?.v ?? 0);
  const totalCustomers = Number(customerCountRow[0]?.v ?? 0);
  const mrr = Number(mrrRow[0]?.mrr ?? 0);
  const activeSubs = Number(activeSubsRow[0]?.v ?? 0);
  const monthDelta =
    previousMonthRevenue > 0
      ? ((monthRevenue - previousMonthRevenue) / previousMonthRevenue) * 100
      : null;

  const trendSeries = fillSeries(trendPoints, trendRows);
  const trendTotal = trendSeries.reduce((total, point) => total + point.amountCents, 0);
  const previousTrendTotal = Number(previousTrendRow[0]?.v ?? 0);
  const trendDelta =
    previousTrendTotal > 0
      ? ((trendTotal - previousTrendTotal) / previousTrendTotal) * 100
      : null;

  const rangeLabel = `${rangeFormatter.format(rangeFrom)} – ${rangeFormatter.format(rangeTo)}`;
  const trendTitle = view === "yearly" ? "Yearly revenue" : "Monthly revenue";

  const planRows = revenueByPlanRows
    .map((row) => ({ name: row.package ?? "Other revenue", amountCents: Number(row.amountCents ?? 0) }))
    .filter((row) => row.amountCents > 0);
  const planTop = planRows.slice(0, 4);
  const planRest = planRows.slice(4).reduce((total, row) => total + row.amountCents, 0);
  const planChartData = [
    ...planTop,
    ...(planRest > 0 ? [{ name: "Other plans", amountCents: planRest }] : []),
  ];
  const planTotal = planChartData.reduce((total, row) => total + row.amountCents, 0);

  const bucketTotals = PAYMENT_BUCKETS.map((bucket) => {
    const matched = paymentStatusRows.filter((row) =>
      (bucket.statuses as readonly string[]).includes(row.status),
    );
    return {
      ...bucket,
      count: matched.reduce((total, row) => total + Number(row.c ?? 0), 0),
      amountCents: matched.reduce((total, row) => total + Number(row.v ?? 0), 0),
    };
  });
  const knownStatuses: string[] = PAYMENT_BUCKETS.flatMap((bucket) => [...bucket.statuses]);
  const otherRows = paymentStatusRows.filter((row) => !knownStatuses.includes(row.status));
  const otherBucket = {
    key: "other",
    label: "Other",
    count: otherRows.reduce((total, row) => total + Number(row.c ?? 0), 0),
    amountCents: otherRows.reduce((total, row) => total + Number(row.v ?? 0), 0),
    bar: "bg-zinc-600",
    dot: "bg-zinc-500",
  };
  const paymentBuckets = [...bucketTotals, ...(otherBucket.count > 0 ? [otherBucket] : [])];
  const paymentTotalCount = paymentBuckets.reduce((total, bucket) => total + bucket.count, 0);
  const paymentTotalAmount = paymentBuckets.reduce(
    (total, bucket) => total + bucket.amountCents,
    0,
  );

  const conversationsTotal = Number(conversationTotalsRow[0]?.total ?? 0);
  const conversationsMonth = Number(conversationTotalsRow[0]?.thisMonth ?? 0);
  const leadsTotal = Number(leadTotalsRow[0]?.total ?? 0);
  const leadsMonth = Number(leadTotalsRow[0]?.thisMonth ?? 0);
  const bookingsTotal = Number(bookingTotalsRow[0]?.total ?? 0);
  const leadRate = percent(leadsTotal, conversationsTotal);
  const bookingRate = percent(bookingsTotal, leadsTotal);

  const growthByKey = new Map(
    customerGrowthRows.map((row) => [row.key, Number(row.c ?? 0)]),
  );
  const growthSeries = growthMonths.map((month) => ({
    label: month.label,
    count: growthByKey.get(month.key) ?? 0,
  }));
  const growthMax = Math.max(1, ...growthSeries.map((month) => month.count));

  const statusTotals = (statuses: string[]) => {
    const matched = paymentStatusRows.filter((row) => statuses.includes(row.status));
    return {
      count: matched.reduce((total, row) => total + Number(row.c ?? 0), 0),
      amountCents: matched.reduce((total, row) => total + Number(row.v ?? 0), 0),
    };
  };
  const paidTotals = statusTotals(["paid"]);
  const failedTotals = statusTotals(["failed"]);
  const refundedTotals = statusTotals(["refunded", "partially_refunded"]);
  const allPaymentsCount = paymentStatusRows.reduce((total, row) => total + Number(row.c ?? 0), 0);
  const allPaymentsAmount = paymentStatusRows.reduce(
    (total, row) => total + Number(row.v ?? 0),
    0,
  );
  const grossTransactionsCount = allPaymentsCount - failedTotals.count;
  const grossTransactionsValue = allPaymentsAmount - failedTotals.amountCents;
  const verifiedCustomers = Number(verifiedCustomersRow[0]?.v ?? 0);
  const subscriptionAdded = Number(subscriptionAddedRow[0]?.v ?? 0);
  const subscriptionAddedCount = Number(subscriptionAddedRow[0]?.c ?? 0);
  const trailingRevenue = Number(trailingRevenueRow[0]?.v ?? 0);
  const priorTrailingRevenue = Number(priorTrailingRevenueRow[0]?.v ?? 0);
  const trailingDelta =
    priorTrailingRevenue > 0
      ? ((trailingRevenue - priorTrailingRevenue) / priorTrailingRevenue) * 100
      : null;

  const ltv = payingCustomers > 0 ? totalRevenue / payingCustomers : 0;
  const monthlyArpu = payingCustomers > 0 ? monthRevenue / payingCustomers : 0;
  const averageOrderValue = paidTotals.count > 0 ? totalRevenue / paidTotals.count : 0;
  const collectionRate = percent(paidTotals.amountCents, grossTransactionsValue);
  const paymentSuccessRate = percent(paidTotals.count, allPaymentsCount);
  const refundRate = percent(refundedTotals.count, allPaymentsCount);
  const payingCustomerRate = percent(payingCustomers, totalCustomers);
  const exportHref = `/api/admin/reports/export?type=payments&from=${dateParamValue(
    rangeFrom,
  )}&to=${dateParamValue(rangeTo)}`;

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back, ${welcomeName}`}
        icon={<LayoutDashboard className="h-5 w-5" aria-hidden="true" />}
        description={`Signed in as ${adminName}. Live figures from your database — only verified payments count as revenue.`}
        action={
          <>
            <a href={exportHref} className="brand-btn-secondary text-xs">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </a>
            <Link href="/admin/reports" className="brand-btn-secondary text-xs">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Reports
            </Link>
            <LiveRefresh updatedAt={new Date().toISOString()} />
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">{trendTitle}</h2>
              <p className="mt-1 text-xs text-zinc-500">
                {rangeLabel} · by {view === "yearly" ? "year" : "month"} · verified payments
              </p>
            </div>
            <RevenueViewFilter
              value={view}
              from={requestedFrom && requestedTo && requestedFrom <= requestedTo ? params.from : undefined}
              to={requestedFrom && requestedTo && requestedFrom <= requestedTo ? params.to : undefined}
            />
          </div>

          <div className="mt-4">
            <RevenueDateRangeFilter
              key={`${view}:${dateParamValue(rangeFrom)}:${dateParamValue(rangeTo)}`}
              from={dateParamValue(rangeFrom)}
              to={dateParamValue(rangeTo)}
              view={view}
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
                    ? "bg-orange-500/15 text-orange-300"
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
            <RevenueAreaChart
              data={trendSeries}
              height={320}
              color={view === "yearly" ? "#fde68a" : "#fb923c"}
            />
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <span className="brand-icon-chip h-9 w-9 rounded-xl">
              <PieChart className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Revenue by plan</h2>
              <p className="text-xs text-zinc-500">Verified payments, all time</p>
            </div>
          </div>

          {planChartData.length === 0 ? (
            <p className="mt-6 text-sm text-zinc-500">No verified payments yet.</p>
          ) : (
            <>
              <div className="mt-2">
                <CategoryPieChart
                  data={planChartData.map((row) => ({
                    name: row.name,
                    value: row.amountCents,
                  }))}
                  height={200}
                />
              </div>
              <ul className="mt-2 space-y-2.5">
                {planChartData.map((row, index) => (
                  <li key={row.name} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: pieColors[index % pieColors.length] }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-zinc-300">{row.name}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-zinc-500">
                        {percent(row.amountCents, planTotal)}%
                      </span>
                      <span className="tabular-nums text-zinc-100">
                        {formatMoney(row.amountCents)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Verified customers"
          value={String(verifiedCustomers)}
          hint={`${totalCustomers} total customers · ${payingCustomers} paying`}
          icon={<BadgeCheck className="h-4 w-4" aria-hidden="true" />}
          tone="green"
        />
        <StatCard
          label="Awaiting payment"
          value={String(pendingPaymentsRow[0]?.c ?? 0)}
          hint={`${formatMoney(pendingAmount)} awaiting verification`}
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
        <StatCard
          label="Active subscriptions"
          value={String(activeSubs)}
          hint={`${formatMoney(mrr)} monthly recurring`}
          icon={<Repeat className="h-4 w-4" aria-hidden="true" />}
          tone="green"
        />
        <StatCard
          label="New customers"
          value={String(newCustomerRow[0]?.v ?? 0)}
          hint="Joined this month"
          icon={<UserCheck className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />

        <StatCard
          label="Failed payments"
          value={String(failedTotals.count)}
          hint={`${formatMoney(failedTotals.amountCents)} failed`}
          icon={<XCircle className="h-4 w-4" aria-hidden="true" />}
          tone="rose"
        />
        <StatCard
          label="Successful payments"
          value={String(paidTotals.count)}
          hint={`${formatMoney(paidTotals.amountCents)} collected`}
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          tone="green"
        />
        <StatCard
          label="Refunds"
          value={String(refundedTotals.count)}
          hint={`${formatMoney(refundedTotals.amountCents)} refunded`}
          icon={<Receipt className="h-4 w-4" aria-hidden="true" />}
          tone="rose"
        />
        <StatCard
          label="Gross transaction value"
          value={formatMoney(grossTransactionsValue)}
          hint={`${grossTransactionsCount} non-failed transaction${grossTransactionsCount === 1 ? "" : "s"}`}
          icon={<BarChart3 className="h-4 w-4" aria-hidden="true" />}
          tone="orange"
        />

        <StatCard
          label="Collected revenue"
          value={formatMoney(totalRevenue)}
          hint={
            monthDelta === null
              ? `${formatMoney(monthRevenue)} this month · previous ${formatMoney(previousMonthRevenue)}`
              : `${formatMoney(monthRevenue)} this month · ${monthDelta >= 0 ? "+" : ""}${monthDelta.toFixed(1)}% vs last month`
          }
          icon={<Wallet className="h-4 w-4" aria-hidden="true" />}
          tone="green"
        />
        <StatCard
          label="Monthly recurring revenue"
          value={formatMoney(mrr)}
          hint={`${activeSubs} active subscription${activeSubs === 1 ? "" : "s"} · ${formatMoney(yearRevenue)} this year`}
          icon={<TrendingUp className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
        <StatCard
          label="Subscription value added"
          value={formatMoney(subscriptionAdded)}
          hint={`New active subscription MRR added this month (${subscriptionAddedCount})`}
          icon={<LineChart className="h-4 w-4" aria-hidden="true" />}
          tone="orange"
        />
        <StatCard
          label="Trailing 30-day revenue"
          value={formatMoney(trailingRevenue)}
          hint={
            trailingDelta === null
              ? `Previous 30 days ${formatMoney(priorTrailingRevenue)}`
              : `${trailingDelta >= 0 ? "+" : ""}${trailingDelta.toFixed(1)}% vs previous 30 days`
          }
          icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />
      </div>

      <div className="mt-8">
        <SectionHeader
          title="Calculated metrics"
          description="Derived from live payment, subscription and customer records."
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Average lifetime value (LTV)"
            value={formatMoney(ltv)}
            hint={`Collected revenue ÷ ${payingCustomers} paying customer${payingCustomers === 1 ? "" : "s"}`}
            icon={<Calculator className="h-4 w-4" aria-hidden="true" />}
            tone="green"
          />
          <StatCard
            label="Monthly ARPU"
            value={formatMoney(monthlyArpu)}
            hint={`This month's revenue ÷ ${payingCustomers} paying customer${payingCustomers === 1 ? "" : "s"}`}
            icon={<Users className="h-4 w-4" aria-hidden="true" />}
            tone="sky"
          />
          <StatCard
            label="Average order value"
            value={formatMoney(averageOrderValue)}
            hint={`Collected revenue ÷ ${paidTotals.count} successful payment${paidTotals.count === 1 ? "" : "s"}`}
            icon={<Receipt className="h-4 w-4" aria-hidden="true" />}
            tone="orange"
          />
          <StatCard
            label="Collection rate"
            value={`${collectionRate}%`}
            hint="Paid value ÷ non-failed transaction value"
            icon={<Percent className="h-4 w-4" aria-hidden="true" />}
            tone="green"
          />
          <StatCard
            label="Payment success rate"
            value={`${paymentSuccessRate}%`}
            hint={`${paidTotals.count} paid ÷ ${allPaymentsCount} total payment${allPaymentsCount === 1 ? "" : "s"}`}
            icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            tone="green"
          />
          <StatCard
            label="Refund rate"
            value={`${refundRate}%`}
            hint={`${refundedTotals.count} refunded ÷ ${allPaymentsCount} total payment${allPaymentsCount === 1 ? "" : "s"}`}
            icon={<XCircle className="h-4 w-4" aria-hidden="true" />}
            tone="rose"
          />
          <StatCard
            label="Paying customer rate"
            value={`${payingCustomerRate}%`}
            hint={`${payingCustomers} of ${totalCustomers} customer${totalCustomers === 1 ? "" : "s"} have paid`}
            icon={<UserCheck className="h-4 w-4" aria-hidden="true" />}
            tone="sky"
          />
          <StatCard
            label="Month-over-month growth"
            value={monthDelta === null ? "—" : `${monthDelta >= 0 ? "+" : ""}${monthDelta.toFixed(1)}%`}
            hint={`${formatMoney(monthRevenue)} this month vs ${formatMoney(previousMonthRevenue)} last month`}
            icon={<TrendingUp className="h-4 w-4" aria-hidden="true" />}
            tone="amber"
          />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <div className="flex items-center gap-3">
            <span className="brand-icon-chip h-9 w-9 rounded-xl">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Platform activity</h2>
              <p className="text-xs text-zinc-500">Assistant usage and conversion funnel</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">Conversations</p>
              <p className="mt-1 text-2xl font-semibold text-white">{conversationsTotal.toLocaleString()}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{conversationsMonth} this month</p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">Leads captured</p>
              <p className="mt-1 text-2xl font-semibold text-white">{leadsTotal.toLocaleString()}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{leadsMonth} this month</p>
            </div>
          </div>

          <div className="mt-5 space-y-3.5">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Chat → lead capture</span>
                <span className="font-medium text-orange-300">{leadRate}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div className="h-full rounded-full bg-orange-500" style={{ width: `${leadRate}%` }} />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Lead → confirmed booking</span>
                <span className="font-medium text-green-300">{bookingRate}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div className="h-full rounded-full bg-green-500" style={{ width: `${bookingRate}%` }} />
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-white/[0.07] pt-4">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>New customers · last 6 months</span>
              <span>{growthSeries.reduce((total, month) => total + month.count, 0)} total</span>
            </div>
            <div className="mt-3 flex h-20 items-stretch gap-2">
              {growthSeries.map((month) => (
                <div key={month.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] tabular-nums text-zinc-500">{month.count}</span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-md bg-orange-500/80"
                      style={{ height: `${Math.max(4, (month.count / growthMax) * 100)}%` }}
                      title={`${month.label}: ${month.count} new customer${month.count === 1 ? "" : "s"}`}
                    />
                  </div>
                  <span className="text-[10px] text-zinc-600">{month.label}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <span className="brand-icon-chip h-9 w-9 rounded-xl">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Payment collection</h2>
              <p className="text-xs text-zinc-500">
                {paymentTotalCount} payment{paymentTotalCount === 1 ? "" : "s"} ·{" "}
                {formatMoney(paymentTotalAmount)}
              </p>
            </div>
          </div>

          <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
            {paymentBuckets
              .filter((bucket) => bucket.amountCents > 0)
              .map((bucket) => (
                <div
                  key={bucket.key}
                  className={bucket.bar}
                  style={{ width: `${percent(bucket.amountCents, paymentTotalAmount)}%` }}
                  title={`${bucket.label}: ${formatMoney(bucket.amountCents)}`}
                />
              ))}
          </div>

          <ul className="mt-5 space-y-3">
            {paymentBuckets.map((bucket) => (
              <li key={bucket.key} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 text-zinc-300">
                  <span className={`h-2.5 w-2.5 rounded-full ${bucket.dot}`} aria-hidden="true" />
                  {bucket.label}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-xs text-zinc-500">{bucket.count}×</span>
                  <span className="tabular-nums text-zinc-100">
                    {formatMoney(bucket.amountCents)}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/[0.07] pt-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">Collection rate</p>
              <p className="mt-1 text-lg font-semibold text-white">{collectionRate}%</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">Unpaid exposure</p>
              <p className="mt-1 text-lg font-semibold text-amber-300">
                {formatMoney(
                  (paymentBuckets.find((bucket) => bucket.key === "pending")?.amountCents ?? 0) +
                    outstanding,
                )}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="brand-icon-chip h-9 w-9 rounded-xl">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-white">Top customers</h2>
                <p className="text-xs text-zinc-500">By verified revenue</p>
              </div>
            </div>
            <Link
              href="/admin/customers"
              className="inline-flex items-center gap-1 text-xs text-orange-300 hover:text-orange-200"
            >
              All <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {topCustomersRows.length === 0 ? (
            <p className="mt-6 text-sm text-zinc-500">No verified payments yet.</p>
          ) : (
            <ol className="mt-5 space-y-2.5">
              {topCustomersRows.map((customer, index) => (
                <li key={customer.userId}>
                  <Link
                    href={`/admin/customers/${customer.userId}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 transition hover:border-orange-500/40 hover:bg-white/[0.04]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-500/15 text-xs font-semibold text-orange-200">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {customer.name || "Customer"}
                        </p>
                        <p className="truncate text-xs text-zinc-500">{customer.email}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm tabular-nums text-zinc-100">
                        {formatMoney(Number(customer.total ?? 0))}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {customer.paymentsCount} payment{Number(customer.paymentsCount) === 1 ? "" : "s"}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionHeader
            title="Latest subscriptions"
            action={
              <Link href="/admin/subscriptions" className="inline-flex items-center gap-1 text-sm text-orange-300 hover:text-orange-200">
                View all <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
          <ul className="space-y-2.5">
            {latestSubscriptions.map(({ subscription, customerName, packageName }) => (
              <li key={subscription.id}>
                <Link href="/admin/subscriptions" className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 transition hover:border-orange-500/40 hover:bg-white/[0.04]">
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
          <SectionHeader
            title="Latest payments"
            action={
              <Link href="/admin/payments" className="inline-flex items-center gap-1 text-sm text-orange-300 hover:text-orange-200">
                View all <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
          <ul className="space-y-2.5">
            {latestPayments.map(({ payment }) => (
              <li key={payment.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{payment.transactionId}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {payment.paymentType} · {formatDate(payment.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-sm tabular-nums text-zinc-200">{formatMoney(payment.amountCents, payment.currency)}</span>
                  <StatusBadge status={payment.status} />
                </div>
              </li>
            ))}
            {latestPayments.length === 0 && <p className="text-sm text-zinc-500">No payments recorded yet.</p>}
          </ul>
        </Card>

        <Card>
          <SectionHeader
            title="Recent customers"
            action={
              <Link href="/admin/customers" className="inline-flex items-center gap-1 text-sm text-orange-300 hover:text-orange-200">
                View all <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
          <ul className="space-y-2.5">
            {latestCustomers.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/customers/${c.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 transition hover:border-orange-500/40 hover:bg-white/[0.04]">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-500/15 text-xs font-semibold text-orange-200">
                      {(c.name.trim().slice(0, 1) || "?").toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{c.name}</p>
                      <p className="truncate text-xs text-zinc-500">{c.email}</p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-zinc-500">{formatDate(c.createdAt)}</span>
                </Link>
              </li>
            ))}
            {latestCustomers.length === 0 && <p className="text-sm text-zinc-500">No customers yet.</p>}
          </ul>
        </Card>

        <Card>
          <SectionHeader
            title="Recent assistants"
            action={
              <Link href="/admin/projects" className="inline-flex items-center gap-1 text-sm text-orange-300 hover:text-orange-200">
                View all <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
          <ul className="space-y-2.5">
            {latestProjects.map(({ project, agentStatus, customerName }) => (
              <li key={project.id}>
                <Link href={`/admin/projects/${project.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 transition hover:border-orange-500/40 hover:bg-white/[0.04]">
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
