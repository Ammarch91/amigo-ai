import { and, eq, gte } from "drizzle-orm";
import { db } from "./db";
import { agents, conversations, leads, projects, widgetEvents } from "./schema";

export const WIDGET_EVENT_TYPES = ["open"] as const;
export type WidgetEventType = (typeof WIDGET_EVENT_TYPES)[number];

export function normalizeWidgetEventType(value: unknown): WidgetEventType | null {
  return typeof value === "string" && (WIDGET_EVENT_TYPES as readonly string[]).includes(value)
    ? (value as WidgetEventType)
    : null;
}

export type WidgetAnalyticsRow = {
  projectId: number;
  title: string;
  assistantName: string;
  opens: number;
  conversations: number;
  leads: number;
  openRate: number;
};

export type WidgetAnalytics = {
  rangeDays: number;
  rangeStart: string;
  totals: { opens: number; conversations: number; leads: number; openRate: number };
  rows: WidgetAnalyticsRow[];
};

/** Chats started per bubble open, capped so other channels never inflate it past 100%. */
function rate(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}

export async function getWidgetAnalytics(
  userId: string,
  rangeDays: 30 | 90,
): Promise<WidgetAnalytics> {
  const rangeStart = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000);
  const empty: WidgetAnalytics = {
    rangeDays,
    rangeStart: rangeStart.toISOString(),
    totals: { opens: 0, conversations: 0, leads: 0, openRate: 0 },
    rows: [],
  };

  const projectRows = await db
    .select({
      id: projects.id,
      title: projects.title,
      assistantName: agents.name,
    })
    .from(projects)
    .leftJoin(agents, eq(agents.projectId, projects.id))
    .where(eq(projects.customerId, userId));

  if (!projectRows.length) return empty;

  const [openRows, conversationRows, leadRows] = await Promise.all([
    db
      .select({ projectId: widgetEvents.projectId, createdAt: widgetEvents.createdAt })
      .from(widgetEvents)
      .where(and(eq(widgetEvents.type, "open"), gte(widgetEvents.createdAt, rangeStart))),
    db
      .select({ projectId: conversations.projectId })
      .from(conversations)
      .where(gte(conversations.createdAt, rangeStart)),
    db
      .select({ projectId: leads.projectId })
      .from(leads)
      .where(gte(leads.createdAt, rangeStart)),
  ]);

  const owned = new Map(projectRows.map((row) => [row.id, row]));
  const tally = new Map<number, { opens: number; conversations: number; leads: number }>();

  for (const row of projectRows) {
    tally.set(row.id, { opens: 0, conversations: 0, leads: 0 });
  }
  for (const row of openRows) {
    const bucket = tally.get(row.projectId);
    if (bucket && owned.has(row.projectId)) bucket.opens += 1;
  }
  for (const row of conversationRows) {
    const bucket = tally.get(row.projectId);
    if (bucket) bucket.conversations += 1;
  }
  for (const row of leadRows) {
    const bucket = tally.get(row.projectId);
    if (bucket) bucket.leads += 1;
  }

  const rows: WidgetAnalyticsRow[] = projectRows
    .map((row) => {
      const bucket = tally.get(row.id) ?? { opens: 0, conversations: 0, leads: 0 };
      return {
        projectId: row.id,
        title: row.title,
        assistantName: row.assistantName ?? "",
        opens: bucket.opens,
        conversations: bucket.conversations,
        leads: bucket.leads,
        openRate: rate(bucket.conversations, bucket.opens),
      };
    })
    .sort((a, b) => b.opens - a.opens);

  const totals = rows.reduce(
    (acc, row) => ({
      opens: acc.opens + row.opens,
      conversations: acc.conversations + row.conversations,
      leads: acc.leads + row.leads,
    }),
    { opens: 0, conversations: 0, leads: 0 },
  );

  return {
    rangeDays,
    rangeStart: rangeStart.toISOString(),
    totals: { ...totals, openRate: rate(totals.conversations, totals.opens) },
    rows,
  };
}
