import Link from "next/link";
import { count, desc, eq, gte, lte, sql, sum, and } from "drizzle-orm";
import {
  ArrowUpRight,
  Bot,
  CalendarDays,
  CalendarRange,
  Clock,
  LayoutDashboard,
  Receipt,
  Repeat,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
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
import { PageHeader, StatCard, StatusBadge, Card, SectionHeader } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { formatMoney, formatDate } from "@/lib/format";
import { revenueByPeriod } from "@/lib/revenue";
import { RevenueAreaChart } from "@/components/admin/charts";
import { RevenueDateRangeFilter } from "@/components/admin/revenue-date-range-filter";
import { RevenueViewFilter } from "@/components/admin/revenue-view-filter";
import { LiveRefresh } from "@/components/admin/live-refresh";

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
  searchParams: Promise<{ view?: string; from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const view: "monthly" | "yearly" = params.view === "yearly" ? "yearly" : "monthly";
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();
  const startOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1));
  const startOfYear = new Date(Date.UTC(currentYear, 0, 1));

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
  ]);

  const totalRevenue = Number(totalRevenueRow[0]?.v ?? 0);
  const monthRevenue = Number(monthRevenueRow[0]?.v ?? 0);
  const yearRevenue = Number(yearRevenueRow[0]?.v ?? 0);
  const pendingAmount = Number(pendingPaymentsRow[0]?.v ?? 0);
  const outstanding = Number(outstandingRow[0]?.v ?? 0);

  const trendSeries = fillSeries(trendPoints, trendRows);
  const trendTotal = trendSeries.reduce((total, point) => total + point.amountCents, 0);
  const previousTrendTotal = Number(previousTrendRow[0]?.v ?? 0);
  const trendDelta =
    previousTrendTotal > 0
      ? ((trendTotal - previousTrendTotal) / previousTrendTotal) * 100
      : null;

  const rangeLabel = `${rangeFormatter.format(rangeFrom)} – ${rangeFormatter.format(rangeTo)}`;
  const trendTitle = view === "yearly" ? "Yearly revenue" : "Monthly revenue";

  const monthlyProjected = await db
    .select({ v: sum(subscriptions.amountCents) })
    .from(subscriptions)
    .where(eq(subscriptions.status, "active"));

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title="Business dashboard"
        icon={<LayoutDashboard className="h-5 w-5" aria-hidden="true" />}
        description="Live figures from your database. Only verified payments count as revenue."
        action={<LiveRefresh updatedAt={new Date().toISOString()} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total revenue (verified)"
          value={formatMoney(totalRevenue)}
          icon={<Wallet className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
        <StatCard
          label="Revenue this month"
          value={formatMoney(monthRevenue)}
          icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}
          tone="mint"
        />
        <StatCard
          label="Revenue this year"
          value={formatMoney(yearRevenue)}
          icon={<CalendarRange className="h-4 w-4" aria-hidden="true" />}
          tone="teal"
        />
        <StatCard
          label="Total customers"
          value={String(customerCountRow[0]?.v ?? 0)}
          hint={`${newCustomerRow[0]?.v ?? 0} new this month`}
          icon={<Users className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />
        <StatCard
          label="Pending payments"
          value={String(pendingPaymentsRow[0]?.c ?? 0)}
          hint={`${formatMoney(pendingAmount)} awaiting`}
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
        <StatCard
          label="AI assistants"
          value={String(assistantTotalRow[0]?.v ?? 0)}
          hint={`${publishedAssistantsRow[0]?.v ?? 0} published`}
          icon={<Bot className="h-4 w-4" aria-hidden="true" />}
          tone="mint"
        />
        <StatCard
          label="Active subscriptions"
          value={String(activeSubsRow[0]?.v ?? 0)}
          hint={`${formatMoney(Number(monthlyProjected[0]?.v ?? 0))} projected per period`}
          icon={<Repeat className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
        <StatCard
          label="Outstanding invoices"
          value={formatMoney(outstanding)}
          hint="Not counted as revenue"
          icon={<Receipt className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
      </div>

      <div className="mt-8">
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
            <RevenueAreaChart
              data={trendSeries}
              height={320}
              color={view === "yearly" ? "#5eead4" : "#34d399"}
            />
          </div>
        </Card>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionHeader
            title="Latest subscriptions"
            action={
              <Link href="/admin/subscriptions" className="inline-flex items-center gap-1 text-sm text-emerald-300 hover:text-emerald-200">
                View all <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
          <ul className="space-y-2.5">
            {latestSubscriptions.map(({ subscription, customerName, packageName }) => (
              <li key={subscription.id}>
                <Link href="/admin/subscriptions" className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 transition hover:border-emerald-500/40 hover:bg-white/[0.04]">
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
              <Link href="/admin/payments" className="inline-flex items-center gap-1 text-sm text-emerald-300 hover:text-emerald-200">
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
              <Link href="/admin/customers" className="inline-flex items-center gap-1 text-sm text-emerald-300 hover:text-emerald-200">
                View all <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
          <ul className="space-y-2.5">
            {latestCustomers.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/customers/${c.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 transition hover:border-emerald-500/40 hover:bg-white/[0.04]">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-semibold text-emerald-200">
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
              <Link href="/admin/projects" className="inline-flex items-center gap-1 text-sm text-emerald-300 hover:text-emerald-200">
                View all <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
          <ul className="space-y-2.5">
            {latestProjects.map(({ project, agentStatus, customerName }) => (
              <li key={project.id}>
                <Link href={`/admin/projects/${project.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 transition hover:border-emerald-500/40 hover:bg-white/[0.04]">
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
