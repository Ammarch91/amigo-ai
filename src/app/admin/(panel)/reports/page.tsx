import Link from "next/link";
import { and, eq, gte, lte, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, invoices, orders } from "@/lib/schema";
import { PageHeader, StatCard, Card } from "@/components/ui-blocks";
import { RevenueLineChart, CategoryPieChart } from "@/components/admin/charts";
import { formatMoney } from "@/lib/format";
import {
  revenueByPeriod,
  revenueByService,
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

  const [series, byService, byType, byCustomer, totals, outstanding, refunds, failedCount, cancelledCount] =
    await Promise.all([
      revenueByPeriod(from, to, granularity),
      revenueByService(from, to),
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
      db
        .select({ count: sql<string>`count(*)` })
        .from(orders)
        .where(and(eq(orders.status, "cancelled"), gte(orders.createdAt, from), lte(orders.createdAt, to))),
    ]);

  const totalRevenueCents = Number(totals[0]?.total ?? 0);
  const oneTimeCents = byType
    .filter((t) => t.paymentType === "one_time" || t.paymentType === "setup")
    .reduce((sum, t) => sum + Number(t.amountCents), 0);
  const recurringCents = byType
    .filter((t) => t.paymentType === "recurring" || t.paymentType === "subscription")
    .reduce((sum, t) => sum + Number(t.amountCents), 0);

  const query = `from=${toDateInput(from)}&to=${toDateInput(to)}`;
  const exportTypes: { type: string; label: string }[] = [
    { type: "daily", label: "Daily revenue" },
    { type: "by_service", label: "By service" },
    { type: "by_package", label: "By package" },
    { type: "by_customer", label: "By customer" },
    { type: "by_payment_type", label: "One-time vs recurring" },
    { type: "invoices_outstanding", label: "Outstanding invoices" },
    { type: "payments", label: "All payments" },
  ];

  return (
    <div>
      <PageHeader
        title="Revenue & reports"
        description="Only verified (paid) payments count as revenue. Unverified or failed payments are excluded."
      />

      <form className="mb-6 flex flex-wrap items-end gap-3" action="/admin/reports">
        <div>
          <label htmlFor="rp-from" className="mb-1.5 block text-xs uppercase tracking-wider text-zinc-500">From</label>
          <input id="rp-from" type="date" name="from" defaultValue={toDateInput(from)} className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div>
          <label htmlFor="rp-to" className="mb-1.5 block text-xs uppercase tracking-wider text-zinc-500">To</label>
          <input id="rp-to" type="date" name="to" defaultValue={toDateInput(to)} className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
        </div>
        <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white">
          Apply
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Verified revenue" value={formatMoney(totalRevenueCents)} hint={`${toDateInput(from)} → ${toDateInput(to)}`} />
        <StatCard label="One-time" value={formatMoney(oneTimeCents)} hint="Setup & project fees" />
        <StatCard label="Recurring" value={formatMoney(recurringCents)} hint="Monthly / yearly plans" />
        <StatCard
          label="Outstanding invoices"
          value={formatMoney(Number(outstanding[0]?.total ?? 0))}
          hint={`${outstanding[0]?.count ?? 0} unpaid invoice(s)`}
        />
        <StatCard label="Refunds" value={formatMoney(Number(refunds[0]?.total ?? 0))} hint={`${refunds[0]?.count ?? 0} payment(s)`} />
        <StatCard label="Failed payments" value={String(failedCount[0]?.count ?? 0)} hint="In selected period" />
        <StatCard label="Cancelled orders" value={String(cancelledCount[0]?.count ?? 0)} hint="In selected period" />
        <StatCard label="Period" value={`${spanDays} days`} hint={granularity === "month" ? "Grouped by month" : "Grouped by day"} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Revenue over time</h2>
          <div className="mt-4">
            {series.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No verified payments in this period.</p>
            ) : (
              <RevenueLineChart data={series} />
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">By one-time vs recurring</h2>
          <div className="mt-4">
            {byType.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No data.</p>
            ) : (
              <>
                <CategoryPieChart
                  data={byType.map((t) => ({
                    name: t.paymentType.replace(/_/g, " "),
                    value: Number(t.amountCents),
                  }))}
                />
                <ul className="mt-3 space-y-1.5 text-sm">
                  {byType.map((t) => (
                    <li key={t.paymentType} className="flex justify-between text-zinc-400">
                      <span className="capitalize">{t.paymentType.replace(/_/g, " ")}</span>
                      <span className="text-zinc-200">{formatMoney(Number(t.amountCents))}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Revenue by service</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {byService.map((r) => (
              <li key={r.service ?? "unassigned"} className="flex justify-between border-b border-white/5 pb-2 text-zinc-400">
                <span>{r.service ?? "Unassigned"}</span>
                <span className="text-zinc-200">{formatMoney(Number(r.amountCents))}</span>
              </li>
            ))}
            {byService.length === 0 && <li className="text-zinc-500">No data.</li>}
          </ul>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Top customers</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {byCustomer.slice(0, 8).map((r) => (
              <li key={r.customerId ?? r.email ?? "unknown"} className="flex justify-between border-b border-white/5 pb-2 text-zinc-400">
                <span className="truncate">{r.name ?? r.email ?? "Unknown"}</span>
                <span className="text-zinc-200">{formatMoney(Number(r.amountCents))}</span>
              </li>
            ))}
            {byCustomer.length === 0 && <li className="text-zinc-500">No data.</li>}
          </ul>
        </Card>
      </div>

      <Card className="mt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Export CSV</h2>
        <p className="mt-1 text-xs text-zinc-500">Exports respect the selected date range (where applicable).</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {exportTypes.map((e) => (
            <a
              key={e.type}
              href={`/api/admin/reports/export?type=${e.type}&${query}`}
              className="rounded-xl border border-white/15 px-3.5 py-2 text-sm text-zinc-200 transition hover:border-violet-500/40 hover:text-white"
            >
              {e.label}
            </a>
          ))}
        </div>
      </Card>

      <p className="mt-6 text-xs text-zinc-500">
        Need a different view? Review individual <Link href="/admin/payments" className="text-violet-300 hover:text-violet-200">payments</Link> or <Link href="/admin/orders" className="text-violet-300 hover:text-violet-200">orders</Link>.
        {series.length === 0 && <span className="ml-1">No verified revenue in this window yet.</span>}
      </p>
    </div>
  );
}
