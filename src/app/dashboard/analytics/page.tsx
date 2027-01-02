import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CalendarDays,
  Download,
  GitBranch,
  Gauge,
  Lock,
  MessageSquare,
  MessagesSquare,
  PieChart,
  Sparkles,
  UserCheck,
  UsersRound,
} from "lucide-react";
import { getSession } from "@/lib/session";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import { PageHeader, SectionHeader, StatCard } from "@/components/ui-blocks";
import { AnalyticsBars } from "@/components/analytics-bars";
import { EmailReportButton } from "@/components/dashboard/email-report-button";
import { WidgetAnalyticsPanel } from "@/components/dashboard/widget-analytics";
import { getWidgetAnalytics } from "@/lib/widget-analytics";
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
    return <span className="text-orange-300">New this month</span>;
  }
  const positive = change >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
        positive
          ? "border-orange-500/25 bg-orange-500/10 text-orange-300"
          : "border-amber-500/25 bg-amber-500/10 text-amber-300"
      }`}
    >
      {positive ? "+" : ""}
      {change}% vs previous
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
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
      <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-white">{value}</p>
      <p className="mt-2 text-xs">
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
        <Link href="/dashboard/projects" className="text-orange-300 hover:text-orange-200">
          Create an assistant
        </Link>{" "}
        to start collecting conversations.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-white/10 text-[11px] uppercase tracking-[0.12em] text-zinc-500">
          <tr>
            <th className="px-5 py-3 font-medium">Assistant</th>
            <th className="px-5 py-3 text-right font-medium">Conversations</th>
            <th className="px-5 py-3 text-right font-medium">Messages</th>
            <th className="px-5 py-3 text-right font-medium">Leads</th>
            <th className="px-5 py-3 text-right font-medium">Bookings</th>
            <th className="px-5 py-3 text-right font-medium">Conversion</th>
            <th className="px-5 py-3 font-medium">Last activity</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06]">
          {rows.map((row) => (
            <tr key={row.projectId} className="transition hover:bg-white/[0.025]">
              <td className="px-5 py-3.5">
                <Link
                  href={`/dashboard/projects/${row.projectId}`}
                  className="font-medium text-white hover:text-orange-200"
                >
                  {row.agentName || row.title}
                </Link>
                {row.agentName && row.agentName !== row.title ? (
                  <p className="text-xs text-zinc-500">{row.title}</p>
                ) : null}
              </td>
              <td className="px-5 py-3.5 text-right tabular-nums text-zinc-200">
                {row.conversations.toLocaleString()}
              </td>
              <td className="px-5 py-3.5 text-right tabular-nums text-zinc-200">
                {row.messages.toLocaleString()}
              </td>
              <td className="px-5 py-3.5 text-right tabular-nums text-zinc-200">
                {row.leads.toLocaleString()}
              </td>
              <td className="px-5 py-3.5 text-right tabular-nums text-zinc-200">
                {row.bookings.toLocaleString()}
              </td>
              <td className="px-5 py-3.5 text-right tabular-nums text-zinc-200">
                {row.conversionRate}%
              </td>
              <td className="whitespace-nowrap px-5 py-3.5 text-zinc-400">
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
  icon,
}: {
  title: string;
  rows: { label: string; count: number }[];
  emptyLabel: string;
  icon: ReactNode;
}) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <div className="brand-card p-6">
      <div className="flex items-center gap-2.5">
        <span className="brand-icon-chip h-9 w-9 rounded-xl">{icon}</span>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">{title}</h3>
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500">{emptyLabel}</p>
      ) : (
        <ul className="mt-4 space-y-3 text-sm">
          {rows.map((row) => (
            <li key={row.label}>
              <div className="flex items-center justify-between gap-2 text-zinc-300">
                <span className="capitalize">{row.label.replace(/_/g, " ")}</span>
                <span className="tabular-nums text-zinc-200">{row.count.toLocaleString()}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-orange-500"
                  style={{ width: `${Math.max(4, Math.round((row.count / max) * 100))}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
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
  const header = (
    <PageHeader
      eyebrow="Insights"
      title="Analytics & reports"
      icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
      description="Long-range trends, per-assistant performance and monthly reports you can export or email."
    />
  );

  if (!hasPlanFeature(plan, "advancedAnalytics")) {
    return (
      <div>
        {header}
        <div className="brand-panel relative overflow-hidden p-8 sm:p-10">
          <div
            className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-orange-500/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 right-0 h-64 w-64 rounded-full bg-orange-400/10 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative max-w-2xl">
            <span className="brand-icon-chip h-12 w-12 rounded-2xl">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="brand-eyebrow mt-5">Growth &amp; Scale plans</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
              Analytics &amp; monthly reports
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Growth includes 30-day trends, per-assistant breakdowns and a monthly emailed
              report. Scale unlocks 90-day trends and unlimited emailed reports.
            </p>
            <ul className="mt-6 grid gap-2.5 text-sm text-zinc-300 sm:grid-cols-2">
              {[
                "30-day trends on Growth, 90-day on Scale",
                "Per-assistant performance table",
                "Lead source & pipeline breakdown",
                "CSV export and emailed monthly reports",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Link href="/dashboard/plan" className="brand-btn-primary mt-7">
              See plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const analyticsWindowDays = plan.limits.analyticsWindowDays;
  const availableRanges = ([30, 90] as AnalyticsRangeDays[]).filter(
    (days) => analyticsWindowDays === null || days <= analyticsWindowDays,
  );
  const requestedRange: AnalyticsRangeDays = params.range === "90" ? 90 : 30;
  const rangeDays: AnalyticsRangeDays = availableRanges.includes(requestedRange)
    ? requestedRange
    : (availableRanges[0] ?? 30);
  const currentMonth = monthKeyFor();
  const selectedMonth = isValidMonthKey(params.month) ? params.month : currentMonth;
  const monthOptions = recentMonthOptions(6);
  const options = monthOptions.some((option) => option.value === selectedMonth)
    ? monthOptions
    : [{ value: selectedMonth, label: monthLabel(selectedMonth) }, ...monthOptions];

  const [advanced, report, widget] = await Promise.all([
    getAdvancedAnalytics(userId, rangeDays),
    getMonthlyReport(userId, selectedMonth),
    getWidgetAnalytics(userId, rangeDays),
  ]);

  const activeAssistants = advanced.assistants.filter((row) => row.conversations > 0).length;

  return (
    <div>
      {header}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
          {availableRanges.map((days) => {
            const active = rangeDays === days;
            return (
              <Link
                key={days}
                href={`/dashboard/analytics?range=${days}&month=${selectedMonth}`}
                className={`rounded-lg px-3.5 py-1.5 text-sm transition ${
                  active
                    ? "bg-orange-700 font-medium text-white shadow-[0_10px_30px_-15px_rgba(249,115,22,0.9)]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Last {days} days
              </Link>
            );
          })}
        </div>
        <p className="text-xs text-zinc-500">
          {formatDate(advanced.rangeStart)} → {formatDate(advanced.rangeEnd)}
        </p>
      </div>

      {analyticsWindowDays !== null && analyticsWindowDays < 90 ? (
        <p className="mb-4 rounded-xl border border-orange-500/20 bg-orange-500/[0.07] px-4 py-3 text-xs leading-relaxed text-zinc-300">
          Your {plan.planName} plan includes up to {analyticsWindowDays}-day analytics.{" "}
          <Link href="/dashboard/plan" className="font-medium text-orange-300 hover:text-orange-200">
            Upgrade to Scale
          </Link>{" "}
          for 90-day trends and unlimited emailed reports.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Conversations"
          value={advanced.totals.conversations.toLocaleString()}
          hint="Chats started in range"
          icon={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
          tone="orange"
        />
        <StatCard
          label="Messages"
          value={advanced.totals.messages.toLocaleString()}
          hint="Across all assistants"
          icon={<MessagesSquare className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
        <StatCard
          label="Leads captured"
          value={advanced.totals.leads.toLocaleString()}
          hint="In selected range"
          icon={<UsersRound className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />
        <StatCard
          label="Confirmed bookings"
          value={advanced.totals.bookings.toLocaleString()}
          hint="In selected range"
          icon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />}
          tone="green"
        />
        <StatCard
          label="Conversion rate"
          value={`${advanced.totals.conversionRate}%`}
          hint={`${advanced.totals.converted} of ${advanced.totals.conversations} chats`}
          icon={<Gauge className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
        <StatCard
          label="Active assistants"
          value={String(activeAssistants)}
          hint="With conversations in range"
          icon={<UserCheck className="h-4 w-4" aria-hidden="true" />}
          tone="orange"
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
          icon={<PieChart className="h-4 w-4" aria-hidden="true" />}
        />
        <BreakdownList
          title="Lead pipeline"
          rows={advanced.leadStatuses}
          emptyLabel="No leads in this range."
          icon={<GitBranch className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      <section className="mt-8">
        <SectionHeader
          title={`Assistant performance · last ${rangeDays} days`}
          description="Conversations, leads and bookings for every assistant in the selected range."
        />
        <div className="brand-card overflow-x-auto">
          <AssistantTable rows={advanced.assistants} />
        </div>
      </section>

      <section className="mt-8">
        <SectionHeader
          title={`Chat widget · last ${rangeDays} days`}
          description="How often visitors open the chat bubble on your site and how many of those opens become conversations and leads."
        />
        <WidgetAnalyticsPanel data={widget} />
      </section>

      <section className="mt-8">
        <SectionHeader
          title="Monthly report"
          description={`Compare a month against the previous one, export it as CSV or email it to your account address.${
            plan.limits.monthlyReportEmails !== null
              ? ` Your ${plan.planName} plan includes ${plan.limits.monthlyReportEmails} emailed report${plan.limits.monthlyReportEmails === 1 ? "" : "s"} per month.`
              : ""
          }`}
          action={
            <form
              method="get"
              action="/dashboard/analytics"
              className="flex flex-wrap items-end gap-2"
            >
              <input type="hidden" name="range" value={rangeDays} />
              <div>
                <label
                  htmlFor="report-month"
                  className="mb-1.5 block text-[11px] uppercase tracking-[0.12em] text-zinc-500"
                >
                  Month
                </label>
                <select
                  id="report-month"
                  name="month"
                  defaultValue={report.month}
                  className="brand-input w-[180px] py-2"
                >
                  {options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="brand-btn-primary py-2">
                View month
              </button>
            </form>
          }
        />

        <div className="brand-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="brand-icon-chip h-9 w-9 rounded-xl">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="text-lg font-semibold tracking-tight text-white">{report.label}</h3>
              </div>
              <p className="mt-2 text-xs text-zinc-500">
                Compared with {monthLabel(previousMonthKey(report.month))}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/account/analytics/export?month=${report.month}`}
                className="brand-btn-secondary py-2"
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

          <div className="mt-5">
            <AnalyticsBars daily={report.daily} label={report.label} />
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-white/[0.07]">
            <AssistantTable rows={report.assistants} />
          </div>
        </div>
      </section>
    </div>
  );
}
