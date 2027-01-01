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

export const CHANNEL_LABELS: Record<string, string> = {
  widget: "Chat widget",
  hosted: "Hosted page",
  domain: "Custom domain",
  chat: "Other",
};

export type WidgetAnalyticsRow = {
  projectId: number;
  title: string;
  assistantName: string;
  opens: number;
  conversations: number;
  leads: number;
  openRate: number;
};

export type ChannelRow = { source: string; label: string; conversations: number; leads: number };
export type HostRow = { host: string; opens: number; conversations: number; leads: number };

export type WidgetAnalytics = {
  rangeDays: number;
  rangeStart: string;
  totals: { opens: number; conversations: number; leads: number; openRate: number };
  funnel: { opens: number; chats: number; leads: number };
  channels: ChannelRow[];
  hosts: HostRow[];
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
    funnel: { opens: 0, chats: 0, leads: 0 },
    channels: [],
    hosts: [],
    rows: [],
  };

  const projectRows = await db
    .select({ id: projects.id, title: projects.title, assistantName: agents.name })
    .from(projects)
    .leftJoin(agents, eq(agents.projectId, projects.id))
    .where(eq(projects.customerId, userId));

  if (!projectRows.length) return empty;

  const [openRows, conversationRows, leadRows] = await Promise.all([
    db
      .select({ projectId: widgetEvents.projectId, host: widgetEvents.host })
      .from(widgetEvents)
      .where(and(eq(widgetEvents.type, "open"), gte(widgetEvents.createdAt, rangeStart))),
    db
      .select({
        projectId: conversations.projectId,
        source: conversations.source,
        host: conversations.host,
      })
      .from(conversations)
      .where(gte(conversations.createdAt, rangeStart)),
    db
      .select({ projectId: leads.projectId, source: leads.source, host: leads.host })
      .from(leads)
      .where(gte(leads.createdAt, rangeStart)),
  ]);

  const owned = new Set(projectRows.map((row) => row.id));
  const tally = new Map<number, { opens: number; conversations: number; leads: number }>();
  const channelTally = new Map<string, { conversations: number; leads: number }>();
  const hostTally = new Map<string, { opens: number; conversations: number; leads: number }>();

  for (const row of projectRows) {
    tally.set(row.id, { opens: 0, conversations: 0, leads: 0 });
  }

  const bumpChannel = (source: string, field: "conversations" | "leads") => {
    const key = source || "chat";
    const bucket = channelTally.get(key) ?? { conversations: 0, leads: 0 };
    bucket[field] += 1;
    channelTally.set(key, bucket);
  };

  const bumpHost = (host: string, field: "opens" | "conversations" | "leads") => {
    if (!host) return;
    const bucket = hostTally.get(host) ?? { opens: 0, conversations: 0, leads: 0 };
    bucket[field] += 1;
    hostTally.set(host, bucket);
  };

  for (const row of openRows) {
    if (!owned.has(row.projectId)) continue;
    tally.get(row.projectId)!.opens += 1;
    bumpHost(row.host, "opens");
  }
  for (const row of conversationRows) {
    const bucket = tally.get(row.projectId);
    if (!bucket) continue;
    bucket.conversations += 1;
    bumpChannel(row.source, "conversations");
    bumpHost(row.host, "conversations");
  }
  for (const row of leadRows) {
    const bucket = tally.get(row.projectId);
    if (!bucket) continue;
    bucket.leads += 1;
    bumpChannel(row.source, "leads");
    bumpHost(row.host, "leads");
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

  const widgetChannel = channelTally.get("widget") ?? { conversations: 0, leads: 0 };

  const channels: ChannelRow[] = [...channelTally.entries()]
    .map(([source, bucket]) => ({
      source,
      label: CHANNEL_LABELS[source] ?? source,
      conversations: bucket.conversations,
      leads: bucket.leads,
    }))
    .sort((a, b) => b.conversations - a.conversations);

  const hosts: HostRow[] = [...hostTally.entries()]
    .map(([host, bucket]) => ({ host, ...bucket }))
    .sort((a, b) => b.conversations + b.opens - (a.conversations + a.opens))
    .slice(0, 8);

  return {
    rangeDays,
    rangeStart: rangeStart.toISOString(),
    totals: { ...totals, openRate: rate(totals.conversations, totals.opens) },
    funnel: { opens: totals.opens, chats: widgetChannel.conversations, leads: widgetChannel.leads },
    channels,
    hosts,
    rows,
  };
}
