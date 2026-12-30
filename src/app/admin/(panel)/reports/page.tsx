import Link from "next/link";
import { CalendarRange, CircleDollarSign, Download, Percent, RotateCcw, TrendingUp, Wallet, XCircle } from "lucide-react";
import { and, eq, gte, lte, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, invoices } from "@/lib/schema";
import { PageHeader, SectionHeader, StatCard, Card } from "@/components/ui-blocks";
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

  const [series, byService, byType, byCustomer, totals, outstanding, refunds, failedCount] =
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
        eyebrow="Billing"
        title="Revenue & reports"
        icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
        description="Only verified (paid) payments count as revenue. Unverified or failed payments are excluded."
      />

      <form className="brand-card mb-6 flex flex-wrap items-end gap-3 p-4" action="/admin/reports">
        <div>
          <label htmlFor="rp-from" className="mb-1.5 block text-[11px] uppercase tracking-[0.12em] text-zinc-500">From</label>
          <input id="rp-from" type="date" name="from" defaultValue={toDateInput(from)} className="brand-input w-[170px]" />
        </div>
        <div>
          <label htmlFor="rp-to" className="mb-1.5 block text-[11px] uppercase tracking-[0.12em] text-zinc-500">To</label>
          <input id="rp-to" type="date" name="to" defaultValue={toDateInput(to)} className="brand-input w-[170px]" />
        </div>
        <button type="submit" className="brand-btn-primary">
          Apply
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Verified revenue"
          value={formatMoney(totalRevenueCents)}
          hint={`${toDateInput(from)} → ${toDateInput(to)}`}
          icon={<Wallet className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
        <StatCard
          label="One-time"
          value={formatMoney(oneTimeCents)}
          hint="Setup & project fees"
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
        <StatCard
          label="Period"
          value={`${spanDays} days`}
          hint={granularity === "month" ? "Grouped by month" : "Grouped by day"}
          icon={<CalendarRange className="h-4 w-4" aria-hidden="true" />}
          tone="violet"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionHeader title="Revenue over time" />
          <div className="mt-4">
            {series.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No verified payments in this period.</p>
            ) : (
              <RevenueLineChart data={series} />
            )}
          </div>
        </Card>

        <Card>
          <SectionHeader title="By one-time vs recurring" />
          <div>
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
          <SectionHeader title="Revenue by service" />
          <ul className="space-y-2.5 text-sm">
            {byService.map((r) => (
              <li key={r.service ?? "unassigned"} className="flex justify-between border-b border-white/[0.06] pb-2.5 text-zinc-400 last:border-0">
                <span>{r.service ?? "Unassigned"}</span>
                <span className="text-zinc-200">{formatMoney(Number(r.amountCents))}</span>
              </li>
            ))}
            {byService.length === 0 && <li className="text-zinc-500">No data.</li>}
          </ul>
        </Card>

        <Card>
          <SectionHeader title="Top customers" />
          <ul className="space-y-2.5 text-sm">
            {byCustomer.slice(0, 8).map((r) => (
              <li key={r.customerId ?? r.email ?? "unknown"} className="flex justify-between border-b border-white/[0.06] pb-2.5 text-zinc-400 last:border-0">
                <span className="truncate">{r.name ?? r.email ?? "Unknown"}</span>
                <span className="text-zinc-200">{formatMoney(Number(r.amountCents))}</span>
              </li>
            ))}
            {byCustomer.length === 0 && <li className="text-zinc-500">No data.</li>}
          </ul>
        </Card>
      </div>

      <Card className="mt-6">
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

      <p className="mt-6 text-xs text-zinc-500">
        Need a different view? Review individual <Link href="/admin/payments" className="text-violet-300 hover:text-violet-200">payments</Link>.
        {series.length === 0 && <span className="ml-1">No verified revenue in this window yet.</span>}
      </p>
    </div>
  );
}
