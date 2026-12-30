import Link from "next/link";
import { ArrowRight, BarChart3, Download, Lock } from "lucide-react";
import { getSession } from "@/lib/session";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import { PageHeader, StatCard, Card } from "@/components/ui-blocks";
import { AnalyticsBars } from "@/components/analytics-bars";
import { EmailReportButton } from "@/components/dashboard/email-report-button";
import {
  getAdvancedAnalytics,
  getMonthlyReport,
  isValidMonthKey,
  monthKeyFor,
  monthLabel,
  percentChange,
  previousMonthKey,
  recentMonthOptions,
  type AnalyticsRangeDays,
  type AssistantAnalyticsRow,
} from "@/lib/analytics";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Analytics & reports" };

function Delta({ current, previous }: { current: number; previous: number }) {
  const change = percentChange(current, previous);
  if (change === null) {
    return <span className="text-emerald-300">New this month</span>;
  }
  const positive = change >= 0;
  return (
    <span className={positive ? "text-emerald-300" : "text-amber-300"}>
      {positive ? "+" : ""}
      {change}% vs previous month
    </span>
  );
}

function ReportMetric({
  label,
  value,
  current,
  previous,
}: {
  label: string;
  value: string;
  current: number;
  previous: number;
}) {
  return (
    <div className="brand-card p-5">
      <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
      <p className="mt-1 text-xs">
        <Delta current={current} previous={previous} />
      </p>
    </div>
  );
}

function AssistantTable({ rows }: { rows: AssistantAnalyticsRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        No assistants yet.{" "}
        <Link href="/dashboard/projects" className="text-violet-300 hover:text-violet-200">
          Create an assistant
        </Link>{" "}
        to start collecting conversations.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
          <tr>
            <th className="px-4 py-3 font-medium">Assistant</th>
            <th className="px-4 py-3 text-right font-medium">Conversations</th>
            <th className="px-4 py-3 text-right font-medium">Messages</th>
            <th className="px-4 py-3 text-right font-medium">Leads</th>
            <th className="px-4 py-3 text-right font-medium">Bookings</th>
            <th className="px-4 py-3 text-right font-medium">Conversion</th>
            <th className="px-4 py-3 font-medium">Last activity</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {rows.map((row) => (
            <tr key={row.projectId}>
              <td className="px-1 py-3.5">
                <Link
                  href={`/dashboard/projects/${row.projectId}`}
                  className="font-medium text-white hover:text-violet-200"
                >
                  {row.agentName || row.title}
                </Link>
                {row.agentName && row.agentName !== row.title ? (
                  <p className="text-xs text-zinc-500">{row.title}</p>
                ) : null}
              </td>
              <td className="px-4 py-3.5 text-right tabular-nums text-zinc-200">
                {row.conversations.toLocaleString()}
              </td>
              <td className="px-4 py-3.5 text-right tabular-nums text-zinc-200">
                {row.messages.toLocaleString()}
              </td>
              <td className="px-4 py-3.5 text-right tabular-nums text-zinc-200">
                {row.leads.toLocaleString()}
              </td>
              <td className="px-4 py-3.5 text-right tabular-nums text-zinc-200">
                {row.bookings.toLocaleString()}
              </td>
              <td className="px-4 py-3.5 text-right tabular-nums text-zinc-200">
                {row.conversionRate}%
              </td>
              <td className="whitespace-nowrap px-4 py-3.5 text-zinc-400">
                {formatDate(row.lastMessageAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BreakdownList({
  title,
  rows,
  emptyLabel,
}: {
  title: string;
  rows: { label: string; count: number }[];
  emptyLabel: string;
}) {
  return (
    <Card>
      <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500">{emptyLabel}</p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {rows.map((row) => (
            <li
              key={row.label}
              className="flex items-center justify-between border-b border-white/5 pb-2 text-zinc-300 last:border-0 last:pb-0"
            >
              <span className="capitalize">{row.label.replace(/_/g, " ")}</span>
              <span className="tabular-nums text-zinc-200">{row.count.toLocaleString()}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default async function DashboardAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; month?: string }>;
}) {
  const session = await getSession();
  const userId = session!.user.id;
  const plan = await getUserPlan(userId);

  if (!hasPlanFeature(plan, "advancedAnalytics")) {
    return (
      <div>
        <PageHeader
          title="Analytics & reports"
          description="Long-range trends, per-assistant performance and monthly reports you can export."
        />
        <div className="brand-card flex flex-col items-start gap-4 p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">
              Advanced analytics is a Scale feature
            </h2>
            <p className="mt-1 max-w-xl text-sm text-zinc-400">
              Get 30 and 90 day trends, per-assistant breakdowns, lead source and pipeline
              insights, plus downloadable and emailable monthly reports.
            </p>
          </div>
          <Link
            href="/dashboard/plan"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            See plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const rangeDays: AnalyticsRangeDays = params.range === "90" ? 90 : 30;
  const currentMonth = monthKeyFor();
  const selectedMonth = isValidMonthKey(params.month) ? params.month : currentMonth;
  const monthOptions = recentMonthOptions(6);
  const options = monthOptions.some((option) => option.value === selectedMonth)
    ? monthOptions
    : [{ value: selectedMonth, label: monthLabel(selectedMonth) }, ...monthOptions];

  const [advanced, report] = await Promise.all([
    getAdvancedAnalytics(userId, rangeDays),
    getMonthlyReport(userId, selectedMonth),
  ]);

  const activeAssistants = advanced.assistants.filter((row) => row.conversations > 0).length;

  return (
    <div>
      <PageHeader
        title="Analytics & reports"
        description="Long-range trends, per-assistant performance and monthly reports you can export or email."
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-wider text-zinc-500">Trend range</span>
        {([30, 90] as AnalyticsRangeDays[]).map((days) => {
          const active = rangeDays === days;
          return (
            <Link
              key={days}
              href={`/dashboard/analytics?range=${days}&month=${selectedMonth}`}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                active
                  ? "bg-violet-500/15 font-medium text-white"
                  : "border border-white/10 text-zinc-400 hover:text-white"
              }`}
            >
              Last {days} days
            </Link>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Conversations"
          value={advanced.totals.conversations.toLocaleString()}
          hint={advanced.rangeStart + " → " + advanced.rangeEnd}
        />
        <StatCard
          label="Messages"
          value={advanced.totals.messages.toLocaleString()}
          hint="Across all assistants"
        />
        <StatCard
          label="Leads captured"
          value={advanced.totals.leads.toLocaleString()}
          hint="In selected range"
        />
        <StatCard
          label="Confirmed bookings"
          value={advanced.totals.bookings.toLocaleString()}
          hint="In selected range"
        />
        <StatCard
          label="Conversion rate"
          value={`${advanced.totals.conversionRate}%`}
          hint={`${advanced.totals.converted} of ${advanced.totals.conversations} chats`}
        />
        <StatCard
          label="Active assistants"
          value={String(activeAssistants)}
          hint="With conversations in range"
        />
      </div>

      <div className="mt-4">
        <AnalyticsBars daily={advanced.daily} label={`Last ${advanced.rangeDays} days`} />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <BreakdownList
          title="Lead sources"
          rows={advanced.leadSources}
          emptyLabel="No leads captured in this range."
        />
        <BreakdownList
          title="Lead pipeline"
          rows={advanced.leadStatuses}
          emptyLabel="No leads in this range."
        />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Assistant performance · last {rangeDays} days
        </h2>
        <div className="brand-card mt-3 overflow-x-auto">
          <AssistantTable rows={advanced.assistants} />
        </div>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Monthly report
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Compare a month against the previous one, export it as CSV or email it to your
              account address.
            </p>
          </div>
          <form
            method="get"
            action="/dashboard/analytics"
            className="flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="range" value={rangeDays} />
            <div>
              <label htmlFor="report-month" className="mb-1.5 block text-xs uppercase tracking-wider text-zinc-500">
                Month
              </label>
              <select
                id="report-month"
                name="month"
                defaultValue={report.month}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
              >
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
            >
              View month
            </button>
          </form>
        </div>

        <div className="brand-card mt-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <h3 className="text-base font-semibold text-white">{report.label}</h3>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Compared with {monthLabel(previousMonthKey(report.month))}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/account/analytics/export?month=${report.month}`}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2 text-sm text-zinc-200 transition hover:border-violet-500/40 hover:text-white"
              >
                <Download className="h-4 w-4" aria-hidden="true" /> Download CSV
              </a>
              <EmailReportButton month={report.month} />
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ReportMetric
              label="Conversations"
              value={report.totals.conversations.toLocaleString()}
              current={report.totals.conversations}
              previous={report.previousTotals.conversations}
            />
            <ReportMetric
              label="Leads"
              value={report.totals.leads.toLocaleString()}
              current={report.totals.leads}
              previous={report.previousTotals.leads}
            />
            <ReportMetric
              label="Bookings"
              value={report.totals.bookings.toLocaleString()}
              current={report.totals.bookings}
              previous={report.previousTotals.bookings}
            />
            <ReportMetric
              label="Conversion rate"
              value={`${report.totals.conversionRate}%`}
              current={report.totals.converted}
              previous={report.previousTotals.converted}
            />
          </div>

          <div className="mt-4">
            <AnalyticsBars daily={report.daily} label={report.label} />
          </div>

          <div className="mt-5 overflow-x-auto">
            <AssistantTable rows={report.assistants} />
          </div>
        </div>
      </section>
    </div>
  );
}
