import Link from "next/link";
import {
  CalendarRange,
  CircleDollarSign,
  Download,
  Percent,
  RotateCcw,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react";
import { and, eq, gte, lte, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, invoices } from "@/lib/schema";
import { PageHeader, SectionHeader, StatCard, Card } from "@/components/ui-blocks";
import { RevenueAreaChart, CategoryPieChart } from "@/components/admin/charts";
import { RevenueDateRangeFilter } from "@/components/admin/revenue-date-range-filter";
import { formatMoney, titleCase } from "@/lib/format";
import {
  revenueByPeriod,
  revenueByPlan,
  revenueByPaymentType,
  revenueByCustomer,
} from "@/lib/revenue";

export const metadata = { title: "Revenue & reports — Admin" };

function toDateInput(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const to = params.to ? new Date(`${params.to}T23:59:59.999Z`) : new Date();
  const from = params.from
    ? new Date(`${params.from}T00:00:00.000Z`)
    : new Date(to.getTime() - 29 * 24 * 60 * 60 * 1000);

  const spanDays = Math.max(1, Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000)));
  const granularity: "day" | "month" = spanDays > 120 ? "month" : "day";
  const fromValue = toDateInput(from);
  const toValue = toDateInput(to);

  const [series, byPlan, byType, byCustomer, totals, outstanding, refunds, failedCount] =
    await Promise.all([
      revenueByPeriod(from, to, granularity),
      revenueByPlan(from, to),
      revenueByPaymentType(from, to),
      revenueByCustomer(from, to),
      db
        .select({ total: sql<string>`coalesce(sum(${payments.amountCents}), 0)` })
        .from(payments)
        .where(and(eq(payments.status, "paid"), gte(payments.paidAt, from), lte(payments.paidAt, to))),
      db
        .select({ total: sql<string>`coalesce(sum(${invoices.totalCents}), 0)`, count: sql<string>`count(*)` })
        .from(invoices)
        .where(inArray(invoices.status, ["draft", "sent", "overdue"])),
      db
        .select({ total: sql<string>`coalesce(sum(${payments.amountCents}), 0)`, count: sql<string>`count(*)` })
        .from(payments)
        .where(inArray(payments.status, ["refunded", "partially_refunded"])),
      db
        .select({ count: sql<string>`count(*)` })
        .from(payments)
        .where(and(eq(payments.status, "failed"), gte(payments.createdAt, from), lte(payments.createdAt, to))),
    ]);

  const totalRevenueCents = Number(totals[0]?.total ?? 0);
  const recurringCents = byType
    .filter((t) => t.paymentType === "recurring" || t.paymentType === "subscription")
    .reduce((sum, t) => sum + Number(t.amountCents), 0);
  const oneTimeCents = Math.max(totalRevenueCents - recurringCents, 0);

  const query = `from=${fromValue}&to=${toValue}`;
  const exportTypes: { type: string; label: string }[] = [
    { type: "daily", label: "Daily revenue" },
    { type: "by_package", label: "By plan" },
    { type: "by_customer", label: "By customer" },
    { type: "by_payment_type", label: "One-time vs recurring" },
    { type: "invoices_outstanding", label: "Outstanding invoices" },
    { type: "payments", label: "All payments" },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Revenue & reports"
        icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
        description="Only verified (paid) payments count as revenue. Unverified or failed payments are excluded."
      />

      <div className="brand-card mb-6 flex flex-wrap items-end justify-between gap-4 p-4">
        <div>
          <p className="brand-eyebrow">Reporting period</p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {spanDays} day{spanDays === 1 ? "" : "s"} · grouped by {granularity} · verified payments
          </p>
        </div>
        <RevenueDateRangeFilter
          key={`${fromValue}:${toValue}`}
          from={fromValue}
          to={toValue}
          view="monthly"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Verified revenue"
          value={formatMoney(totalRevenueCents)}
          hint={`${fromValue} → ${toValue}`}
          icon={<Wallet className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
        <StatCard
          label="One-time"
          value={formatMoney(oneTimeCents)}
          hint="Setup, project & custom fees"
          icon={<CircleDollarSign className="h-4 w-4" aria-hidden="true" />}
          tone="violet"
        />
        <StatCard
          label="Recurring"
          value={formatMoney(recurringCents)}
          hint="Monthly / yearly plans"
          icon={<Percent className="h-4 w-4" aria-hidden="true" />}
          tone="fuchsia"
        />
        <StatCard
          label="Outstanding invoices"
          value={formatMoney(Number(outstanding[0]?.total ?? 0))}
          hint={`${outstanding[0]?.count ?? 0} unpaid invoice(s)`}
          icon={<CalendarRange className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
        <StatCard
          label="Refunds"
          value={formatMoney(Number(refunds[0]?.total ?? 0))}
          hint={`${refunds[0]?.count ?? 0} payment(s)`}
          icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />
        <StatCard
          label="Failed payments"
          value={String(failedCount[0]?.count ?? 0)}
          hint="In selected period"
          icon={<XCircle className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
      </div>

      <Card className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Revenue over time
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              {fromValue} → {toValue} · by {granularity} · verified payments
            </p>
          </div>
          <p className="text-2xl font-semibold tracking-tight text-white">
            {formatMoney(totalRevenueCents)}
          </p>
        </div>
        <div className="mt-5">
          {series.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-14 text-center">
              <TrendingUp className="h-5 w-5 text-zinc-500" aria-hidden="true" />
              <p className="mt-2 text-sm text-zinc-400">No verified payments in this period</p>
              <p className="mt-1 text-xs text-zinc-500">
                Adjust the date range or verify pending payments.
              </p>
            </div>
          ) : (
            <RevenueAreaChart data={series} height={300} />
          )}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionHeader
            title="By payment type"
            description="Verified revenue split by billing model."
          />
          {byType.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">No data in this period.</p>
          ) : (
            <>
              <CategoryPieChart
                data={byType.map((t) => ({
                  name: titleCase(t.paymentType),
                  value: Number(t.amountCents),
                }))}
              />
              <ul className="mt-3 space-y-1.5 text-sm">
                {byType.map((t) => (
                  <li key={t.paymentType} className="flex justify-between text-zinc-400">
                    <span>{titleCase(t.paymentType)}</span>
                    <span className="text-zinc-200">{formatMoney(Number(t.amountCents))}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card>
          <SectionHeader
            title="Revenue by plan"
            description="Where the money comes from, grouped by plan."
          />
          <ul className="space-y-2.5 text-sm">
            {byPlan.map((r) => (
              <li
                key={r.package ?? "unassigned"}
                className="flex justify-between border-b border-white/[0.06] pb-2.5 text-zinc-400 last:border-0"
              >
                <span>{r.package ?? "Unassigned / legacy"}</span>
                <span className="text-zinc-200">{formatMoney(Number(r.amountCents))}</span>
              </li>
            ))}
            {byPlan.length === 0 && (
              <li className="py-8 text-center text-sm text-zinc-500">No data in this period.</li>
            )}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionHeader
            title="Top customers"
            description="Highest verified spend in the selected range."
          />
          <ul className="space-y-2.5 text-sm">
            {byCustomer.slice(0, 8).map((r) => (
              <li
                key={r.customerId ?? r.email ?? "unknown"}
                className="flex justify-between border-b border-white/[0.06] pb-2.5 text-zinc-400 last:border-0"
              >
                <span className="truncate">{r.name ?? r.email ?? "Unknown"}</span>
                <span className="text-zinc-200">{formatMoney(Number(r.amountCents))}</span>
              </li>
            ))}
            {byCustomer.length === 0 && (
              <li className="py-8 text-center text-sm text-zinc-500">No data in this period.</li>
            )}
          </ul>
        </Card>

        <Card>
          <SectionHeader
            title="Export CSV"
            description="Exports respect the selected date range (where applicable)."
          />
          <div className="flex flex-wrap gap-2">
            {exportTypes.map((e) => (
              <a
                key={e.type}
                href={`/api/admin/reports/export?type=${e.type}&${query}`}
                className="brand-btn-secondary py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> {e.label}
              </a>
            ))}
          </div>
        </Card>
      </div>

      <p className="mt-6 text-xs text-zinc-500">
        Need a different view? Review individual{" "}
        <Link href="/admin/payments" className="text-violet-300 hover:text-violet-200">
          payments
        </Link>
        .
      </p>
    </div>
  );
}
