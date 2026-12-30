import { and, eq, gte, isNotNull, lt, sql } from "drizzle-orm";
import { db } from "./db";
import {
  agents,
  bookings,
  conversationMessages,
  conversations,
  leads,
  projects,
} from "./schema";
import type { AnalyticsSeriesPoint } from "./conversations";
import { toCsv } from "./leads";

export type AnalyticsRangeDays = 30 | 90;

export type RangeMetrics = {
  conversations: number;
  messages: number;
  leads: number;
  bookings: number;
  converted: number;
  conversionRate: number;
};

export type AssistantAnalyticsRow = {
  projectId: number;
  title: string;
  agentName: string | null;
  conversations: number;
  messages: number;
  leads: number;
  bookings: number;
  converted: number;
  conversionRate: number;
  lastMessageAt: Date | null;
};

export type LabeledCount = { label: string; count: number };

export type AdvancedAnalytics = {
  rangeDays: AnalyticsRangeDays;
  rangeStart: string;
  rangeEnd: string;
  totals: RangeMetrics;
  daily: AnalyticsSeriesPoint[];
  assistants: AssistantAnalyticsRow[];
  leadSources: LabeledCount[];
  leadStatuses: LabeledCount[];
};

export type MonthlyReport = {
  month: string;
  label: string;
  totals: RangeMetrics;
  previousTotals: RangeMetrics;
  daily: AnalyticsSeriesPoint[];
  assistants: AssistantAnalyticsRow[];
  leadSources: LabeledCount[];
  leadStatuses: LabeledCount[];
};

const DAY_MS = 24 * 60 * 60 * 1000;
const dayBucket = sql<string>`to_char(${conversations.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;

export function monthKeyFor(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

export function isValidMonthKey(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value));
}

export function monthRange(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, monthNumber - 1, 1));
  const end = new Date(Date.UTC(year, monthNumber, 1));
  return { start, end };
}

export function monthLabel(month: string) {
  const { start } = monthRange(month);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(start);
}

export function previousMonthKey(month: string) {
  const { start } = monthRange(month);
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1))
    .toISOString()
    .slice(0, 7);
}

export function recentMonthOptions(count = 6, now = new Date()) {
  const options: { value: string; label: string }[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const value = date.toISOString().slice(0, 7);
    options.push({ value, label: monthLabel(value) });
  }
  return options;
}

function buildSeries(
  rows: { day: string | null; count: string | number }[],
  start: Date,
  end: Date,
): AnalyticsSeriesPoint[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!row.day) continue;
    counts.set(row.day, Number(row.count ?? 0));
  }
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / DAY_MS));
  const series: AnalyticsSeriesPoint[] = [];
  for (let i = 0; i < totalDays; i += 1) {
    const date = new Date(start.getTime() + i * DAY_MS);
    const key = date.toISOString().slice(0, 10);
    series.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return series;
}

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

async function getRangeMetrics(
  userId: string,
  start: Date,
  end: Date,
): Promise<RangeMetrics> {
  const ownership = eq(projects.customerId, userId);
  const [[convRow], [msgRow], [leadRow], [bookingRow], [convertedRow]] = await Promise.all([
    db
      .select({ count: sql<string>`count(*)` })
      .from(conversations)
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(
        and(
          ownership,
          gte(conversations.createdAt, start),
          lt(conversations.createdAt, end),
        ),
      ),
    db
      .select({ count: sql<string>`count(*)` })
      .from(conversationMessages)
      .innerJoin(conversations, eq(conversationMessages.conversationId, conversations.id))
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(
        and(
          ownership,
          gte(conversationMessages.createdAt, start),
          lt(conversationMessages.createdAt, end),
        ),
      ),
    db
      .select({ count: sql<string>`count(*)` })
      .from(leads)
      .innerJoin(projects, eq(leads.projectId, projects.id))
      .where(and(ownership, gte(leads.createdAt, start), lt(leads.createdAt, end))),
    db
      .select({ count: sql<string>`count(*)` })
      .from(bookings)
      .innerJoin(projects, eq(bookings.projectId, projects.id))
      .where(
        and(
          ownership,
          eq(bookings.status, "confirmed"),
          gte(bookings.createdAt, start),
          lt(bookings.createdAt, end),
        ),
      ),
    db
      .select({ count: sql<string>`count(*)` })
      .from(conversations)
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(
        and(
          ownership,
          isNotNull(conversations.leadId),
          gte(conversations.createdAt, start),
          lt(conversations.createdAt, end),
        ),
      ),
  ]);

  const conversationCount = Number(convRow?.count ?? 0);
  const converted = Number(convertedRow?.count ?? 0);
  return {
    conversations: conversationCount,
    messages: Number(msgRow?.count ?? 0),
    leads: Number(leadRow?.count ?? 0),
    bookings: Number(bookingRow?.count ?? 0),
    converted,
    conversionRate:
      conversationCount > 0 ? Math.round((converted / conversationCount) * 100) : 0,
  };
}

async function getAssistantBreakdown(
  userId: string,
  start: Date,
  end: Date,
): Promise<AssistantAnalyticsRow[]> {
  const ownership = eq(projects.customerId, userId);
  const [
    projectRows,
    conversationRows,
    messageRows,
    leadRows,
    bookingRows,
    convertedRows,
  ] = await Promise.all([
    db
      .select({ id: projects.id, title: projects.title, agentName: agents.name })
      .from(projects)
      .leftJoin(agents, eq(agents.projectId, projects.id))
      .where(ownership),
    db
      .select({
        projectId: conversations.projectId,
        count: sql<string>`count(*)`,
        lastMessageAt: sql<Date | null>`max(${conversations.lastMessageAt})`,
      })
      .from(conversations)
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(
        and(
          ownership,
          gte(conversations.createdAt, start),
          lt(conversations.createdAt, end),
        ),
      )
      .groupBy(conversations.projectId),
    db
      .select({ projectId: conversations.projectId, count: sql<string>`count(*)` })
      .from(conversationMessages)
      .innerJoin(conversations, eq(conversationMessages.conversationId, conversations.id))
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(
        and(
          ownership,
          gte(conversationMessages.createdAt, start),
          lt(conversationMessages.createdAt, end),
        ),
      )
      .groupBy(conversations.projectId),
    db
      .select({ projectId: leads.projectId, count: sql<string>`count(*)` })
      .from(leads)
      .innerJoin(projects, eq(leads.projectId, projects.id))
      .where(and(ownership, gte(leads.createdAt, start), lt(leads.createdAt, end)))
      .groupBy(leads.projectId),
    db
      .select({ projectId: bookings.projectId, count: sql<string>`count(*)` })
      .from(bookings)
      .innerJoin(projects, eq(bookings.projectId, projects.id))
      .where(
        and(
          ownership,
          eq(bookings.status, "confirmed"),
          gte(bookings.createdAt, start),
          lt(bookings.createdAt, end),
        ),
      )
      .groupBy(bookings.projectId),
    db
      .select({ projectId: conversations.projectId, count: sql<string>`count(*)` })
      .from(conversations)
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(
        and(
          ownership,
          isNotNull(conversations.leadId),
          gte(conversations.createdAt, start),
          lt(conversations.createdAt, end),
        ),
      )
      .groupBy(conversations.projectId),
  ]);

  const conversationMap = new Map(conversationRows.map((row) => [row.projectId, row]));
  const messageMap = new Map(messageRows.map((row) => [row.projectId, Number(row.count)]));
  const leadMap = new Map(leadRows.map((row) => [row.projectId, Number(row.count)]));
  const bookingMap = new Map(bookingRows.map((row) => [row.projectId, Number(row.count)]));
  const convertedMap = new Map(
    convertedRows.map((row) => [row.projectId, Number(row.count)]),
  );

  return projectRows
    .map((project) => {
      const conversationCount = Number(conversationMap.get(project.id)?.count ?? 0);
      const converted = convertedMap.get(project.id) ?? 0;
      return {
        projectId: project.id,
        title: project.title,
        agentName: project.agentName,
        conversations: conversationCount,
        messages: messageMap.get(project.id) ?? 0,
        leads: leadMap.get(project.id) ?? 0,
        bookings: bookingMap.get(project.id) ?? 0,
        converted,
        conversionRate:
          conversationCount > 0 ? Math.round((converted / conversationCount) * 100) : 0,
        lastMessageAt: toDate(conversationMap.get(project.id)?.lastMessageAt),
      };
    })
    .sort((a, b) => b.conversations - a.conversations || a.title.localeCompare(b.title));
}

async function getLeadBreakdowns(userId: string, start: Date, end: Date) {
  const ownership = eq(projects.customerId, userId);
  const [sourceRows, statusRows] = await Promise.all([
    db
      .select({ label: leads.source, count: sql<string>`count(*)` })
      .from(leads)
      .innerJoin(projects, eq(leads.projectId, projects.id))
      .where(and(ownership, gte(leads.createdAt, start), lt(leads.createdAt, end)))
      .groupBy(leads.source),
    db
      .select({ label: leads.status, count: sql<string>`count(*)` })
      .from(leads)
      .innerJoin(projects, eq(leads.projectId, projects.id))
      .where(and(ownership, gte(leads.createdAt, start), lt(leads.createdAt, end)))
      .groupBy(leads.status),
  ]);

  const toCounts = (rows: { label: string; count: string }[]): LabeledCount[] =>
    rows
      .map((row) => ({ label: row.label || "unknown", count: Number(row.count ?? 0) }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  return { leadSources: toCounts(sourceRows), leadStatuses: toCounts(statusRows) };
}

async function getDailyRows(userId: string, start: Date, end: Date) {
  return db
    .select({ day: dayBucket, count: sql<string>`count(*)` })
    .from(conversations)
    .innerJoin(projects, eq(conversations.projectId, projects.id))
    .where(
      and(
        eq(projects.customerId, userId),
        gte(conversations.createdAt, start),
        lt(conversations.createdAt, end),
      ),
    )
    .groupBy(dayBucket);
}

export async function getAdvancedAnalytics(
  userId: string,
  rangeDays: AnalyticsRangeDays = 30,
): Promise<AdvancedAnalytics> {
  const now = new Date();
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  const start = new Date(end.getTime() - rangeDays * DAY_MS);

  const [totals, assistantRows, dailyRows, breakdowns] = await Promise.all([
    getRangeMetrics(userId, start, end),
    getAssistantBreakdown(userId, start, end),
    getDailyRows(userId, start, end),
    getLeadBreakdowns(userId, start, end),
  ]);

  return {
    rangeDays,
    rangeStart: start.toISOString().slice(0, 10),
    rangeEnd: new Date(end.getTime() - DAY_MS).toISOString().slice(0, 10),
    totals,
    daily: buildSeries(dailyRows, start, end),
    assistants: assistantRows,
    ...breakdowns,
  };
}

export async function getMonthlyReport(
  userId: string,
  month: string,
): Promise<MonthlyReport> {
  const { start, end } = monthRange(month);
  const [year, monthNumber] = month.split("-").map(Number);
  const previousStart = new Date(Date.UTC(year, monthNumber - 2, 1));

  const [
    totals,
    previousTotals,
    assistants,
    dailyRows,
    breakdowns,
  ] = await Promise.all([
    getRangeMetrics(userId, start, end),
    getRangeMetrics(userId, previousStart, start),
    getAssistantBreakdown(userId, start, end),
    getDailyRows(userId, start, end),
    getLeadBreakdowns(userId, start, end),
  ]);

  return {
    month,
    label: monthLabel(month),
    totals,
    previousTotals,
    daily: buildSeries(dailyRows, start, end),
    assistants,
    ...breakdowns,
  };
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}

export function buildMonthlyReportCsv(report: MonthlyReport): string {
  const headers = [
    "Section",
    "Assistant",
    "Conversations",
    "Messages",
    "Leads",
    "Bookings",
    "Converted",
    "Conversion rate (%)",
  ];
  const metricCells = (metrics: RangeMetrics) => [
    metrics.conversations,
    metrics.messages,
    metrics.leads,
    metrics.bookings,
    metrics.converted,
    metrics.conversionRate,
  ];
  const rows: unknown[][] = [
    ["Summary", "All assistants", ...metricCells(report.totals)],
    ["Previous month", "All assistants", ...metricCells(report.previousTotals)],
    ...report.assistants.map((assistant) => [
      "Assistant",
      assistant.agentName || assistant.title,
      assistant.conversations,
      assistant.messages,
      assistant.leads,
      assistant.bookings,
      assistant.converted,
      assistant.conversionRate,
    ]),
  ];
  return toCsv(headers, rows);
}

export function buildMonthlyReportText(report: MonthlyReport): {
  subject: string;
  body: string;
} {
  const current = report.totals;
  const previous = report.previousTotals;
  function changeLine(label: string, value: number, prior: number) {
    const change = percentChange(value, prior);
    const suffix =
      change === null
        ? "no change"
        : change === 0
          ? "0%"
          : `${change > 0 ? "+" : ""}${change}% vs previous month`;
    return `${label}: ${value.toLocaleString()} (${suffix})`;
  }

  const lines = [
    `Monthly assistant report — ${report.label}`,
    "",
    changeLine("Conversations", current.conversations, previous.conversations),
    changeLine("Messages", current.messages, previous.messages),
    changeLine("Leads", current.leads, previous.leads),
    changeLine("Confirmed bookings", current.bookings, previous.bookings),
    `Conversion rate: ${current.conversionRate}% (${current.converted} of ${current.conversations} conversations)`,
    "",
    "Assistant breakdown",
    ...(report.assistants.length > 0
      ? report.assistants.map(
          (assistant) =>
            `- ${assistant.agentName || assistant.title}: ${assistant.conversations} conversations, ${assistant.leads} leads, ${assistant.bookings} bookings, ${assistant.conversionRate}% conversion`,
        )
      : ["- No assistants yet."]),
    "",
    "Lead sources",
    ...(report.leadSources.length > 0
      ? report.leadSources.map((source) => `- ${source.label}: ${source.count}`)
      : ["- No leads in this month."]),
  ];

  return {
    subject: `Amigo AI monthly report — ${report.label}`,
    body: lines.join("\n"),
  };
}
