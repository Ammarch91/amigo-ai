import { and, asc, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db } from "./db";
import {
  bookings,
  conversationMessages,
  conversations,
  leads,
  projects,
} from "./schema";

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type ConversationRow = typeof conversations.$inferSelect;
export type ConversationMessageRow = typeof conversationMessages.$inferSelect;

export const CONVERSATION_PAGE_SIZE = 12;

export function isSessionId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9-]{8,80}$/.test(value);
}

async function findConversation(projectId: number, sessionId: string) {
  const rows = await db
    .select()
    .from(conversations)
    .where(
      and(eq(conversations.projectId, projectId), eq(conversations.sessionId, sessionId)),
    )
    .limit(1);
  return rows[0] ?? null;
}

export const CHAT_SOURCES = ["widget", "hosted", "domain", "chat"] as const;
export type ChatSource = (typeof CHAT_SOURCES)[number];

export function normalizeChatSource(value: unknown): ChatSource {
  return typeof value === "string" && (CHAT_SOURCES as readonly string[]).includes(value)
    ? (value as ChatSource)
    : "chat";
}

/**
 * The host a visitor chatted from. Kept as a bare lowercase hostname so the
 * same site is not counted twice (`Shop.Example.com` vs `shop.example.com`).
 */
export function normalizeChatHost(value: unknown): string {
  if (typeof value !== "string") return "";
  const host = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split(/[/?#]/)[0]!
    .replace(/:\d+$/, "");
  return /^[a-z0-9.-]{1,200}$/.test(host) ? host : "";
}

export async function recordChatExchange(input: {
  projectId: number;
  agentId: number;
  greeting: string;
  sessionId: string | null;
  history: ChatTurn[];
  reply: string;
  source?: ChatSource;
  host?: string;
}) {
  const sessionId = input.sessionId && isSessionId(input.sessionId) ? input.sessionId : null;
  if (!sessionId) return null;

  let conversation: ConversationRow | null = await findConversation(input.projectId, sessionId);

  if (!conversation) {
    const greeting = input.greeting.trim().slice(0, 2000);
    const [created] = await db
      .insert(conversations)
      .values({
        projectId: input.projectId,
        agentId: input.agentId,
        sessionId,
        source: input.source ?? "chat",
        host: normalizeChatHost(input.host),
        greetingStored: Boolean(greeting),
        messageCount: greeting ? 1 : 0,
        lastMessageAt: new Date(),
        lastMessagePreview: greeting.slice(0, 160),
      })
      .onConflictDoNothing()
      .returning();

    conversation = created ?? (await findConversation(input.projectId, sessionId));
    if (!conversation) return null;

    if (created && greeting) {
      await db.insert(conversationMessages).values({
        conversationId: created.id,
        role: "assistant",
        content: greeting,
      });
    }
  }

  const [countRow] = await db
    .select({ count: sql<string>`count(*)` })
    .from(conversationMessages)
    .where(eq(conversationMessages.conversationId, conversation.id));
  const total = Number(countRow?.count ?? 0);
  const offset = conversation.greetingStored ? 1 : 0;
  const historyStored = Math.max(0, total - offset);

  const pending = input.history
    .slice(historyStored)
    .filter((message) => message.content.trim().length > 0)
    .map((message) => ({
      conversationId: conversation!.id,
      role: message.role,
      content: message.content.trim().slice(0, 4000),
    }));
  pending.push({
    conversationId: conversation.id,
    role: "assistant",
    content: input.reply.trim().slice(0, 4000),
  });

  if (pending.length > 0) {
    await db.insert(conversationMessages).values(pending);
  }

  await db
    .update(conversations)
    .set({
      agentId: input.agentId,
      messageCount: total + pending.length,
      lastMessageAt: new Date(),
      lastMessagePreview: input.reply.trim().slice(0, 160),
    })
    .where(eq(conversations.id, conversation.id));

  return conversation.id;
}

export async function linkConversationToLead(input: {
  projectId: number;
  sessionId: string | null;
  leadId: number;
  name: string;
  email: string;
}) {
  if (!input.sessionId || !isSessionId(input.sessionId)) return;
  await db
    .update(conversations)
    .set({
      visitorName: input.name.slice(0, 120),
      visitorEmail: input.email.toLowerCase().slice(0, 200),
      leadId: input.leadId,
    })
    .where(
      and(
        eq(conversations.projectId, input.projectId),
        eq(conversations.sessionId, input.sessionId),
      ),
    );
}

export async function listConversationsForUser(
  userId: string,
  options: { projectId?: number | null; page?: number; pageSize?: number } = {},
) {
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? CONVERSATION_PAGE_SIZE));
  const page = Math.max(1, options.page ?? 1);
  const conditions = [eq(projects.customerId, userId)];
  if (options.projectId) conditions.push(eq(conversations.projectId, options.projectId));
  const where = and(...conditions);

  const [countRow] = await db
    .select({ count: sql<string>`count(*)` })
    .from(conversations)
    .innerJoin(projects, eq(conversations.projectId, projects.id))
    .where(where);

  const rows = await db
    .select({ conversation: conversations, projectTitle: projects.title })
    .from(conversations)
    .innerJoin(projects, eq(conversations.projectId, projects.id))
    .where(where)
    .orderBy(desc(conversations.lastMessageAt), desc(conversations.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return {
    rows,
    total: Number(countRow?.count ?? 0),
    page,
    pageSize,
  };
}

export async function getConversationForUser(conversationId: number, userId: string) {
  const rows = await db
    .select({ conversation: conversations, projectTitle: projects.title })
    .from(conversations)
    .innerJoin(projects, eq(conversations.projectId, projects.id))
    .where(and(eq(conversations.id, conversationId), eq(projects.customerId, userId)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const messages = await db
    .select({
      id: conversationMessages.id,
      role: conversationMessages.role,
      content: conversationMessages.content,
      createdAt: conversationMessages.createdAt,
    })
    .from(conversationMessages)
    .where(eq(conversationMessages.conversationId, conversationId))
    .orderBy(asc(conversationMessages.id));

  return { ...row, messages };
}

export async function setConversationStatus(
  conversationId: number,
  userId: string,
  status: "open" | "archived",
) {
  const owned = await db
    .select({ id: conversations.id })
    .from(conversations)
    .innerJoin(projects, eq(conversations.projectId, projects.id))
    .where(and(eq(conversations.id, conversationId), eq(projects.customerId, userId)))
    .limit(1);
  if (!owned[0]) return null;
  const [updated] = await db
    .update(conversations)
    .set({ status })
    .where(eq(conversations.id, conversationId))
    .returning();
  return updated ?? null;
}

export type AnalyticsSeriesPoint = { date: string; count: number };

export type ConversationAnalytics = {
  conversations: number;
  messages: number;
  leads: number;
  bookings: number;
  converted: number;
  conversionRate: number;
  daily: AnalyticsSeriesPoint[];
};

function buildDailySeries(
  rows: { day: string | null; count: string | number }[],
  days = 14,
): AnalyticsSeriesPoint[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!row.day) continue;
    counts.set(row.day, Number(row.count ?? 0));
  }
  const series: AnalyticsSeriesPoint[] = [];
  const today = new Date();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset),
    );
    const key = date.toISOString().slice(0, 10);
    series.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return series;
}

const dayBucket = sql<string>`to_char(${conversations.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;

export async function getProjectAnalytics(projectId: number): Promise<ConversationAnalytics> {
  const since = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);
  const [
    [convRow],
    [msgRow],
    [leadRow],
    [bookingRow],
    [convertedRow],
    dailyRows,
  ] = await Promise.all([
    db
      .select({ count: sql<string>`count(*)` })
      .from(conversations)
      .where(eq(conversations.projectId, projectId)),
    db
      .select({ count: sql<string>`count(*)` })
      .from(conversationMessages)
      .innerJoin(conversations, eq(conversationMessages.conversationId, conversations.id))
      .where(eq(conversations.projectId, projectId)),
    db
      .select({ count: sql<string>`count(*)` })
      .from(leads)
      .where(eq(leads.projectId, projectId)),
    db
      .select({ count: sql<string>`count(*)` })
      .from(bookings)
      .where(and(eq(bookings.projectId, projectId), eq(bookings.status, "confirmed"))),
    db
      .select({ count: sql<string>`count(*)` })
      .from(conversations)
      .where(and(eq(conversations.projectId, projectId), isNotNull(conversations.leadId))),
    db
      .select({ day: dayBucket, count: sql<string>`count(*)` })
      .from(conversations)
      .where(and(eq(conversations.projectId, projectId), gte(conversations.createdAt, since)))
      .groupBy(dayBucket),
  ]);

  const conversationCount = Number(convRow?.count ?? 0);
  const converted = Number(convertedRow?.count ?? 0);
  return {
    conversations: conversationCount,
    messages: Number(msgRow?.count ?? 0),
    leads: Number(leadRow?.count ?? 0),
    bookings: Number(bookingRow?.count ?? 0),
    converted,
    conversionRate: conversationCount > 0 ? Math.round((converted / conversationCount) * 100) : 0,
    daily: buildDailySeries(dailyRows),
  };
}

export async function getWorkspaceAnalytics(userId: string): Promise<ConversationAnalytics> {
  const since = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);
  const ownership = eq(projects.customerId, userId);

  const [
    [convRow],
    [msgRow],
    [leadRow],
    [bookingRow],
    [convertedRow],
    dailyRows,
  ] = await Promise.all([
    db
      .select({ count: sql<string>`count(*)` })
      .from(conversations)
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(ownership),
    db
      .select({ count: sql<string>`count(*)` })
      .from(conversationMessages)
      .innerJoin(conversations, eq(conversationMessages.conversationId, conversations.id))
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(ownership),
    db
      .select({ count: sql<string>`count(*)` })
      .from(leads)
      .innerJoin(projects, eq(leads.projectId, projects.id))
      .where(ownership),
    db
      .select({ count: sql<string>`count(*)` })
      .from(bookings)
      .innerJoin(projects, eq(bookings.projectId, projects.id))
      .where(and(ownership, eq(bookings.status, "confirmed"))),
    db
      .select({ count: sql<string>`count(*)` })
      .from(conversations)
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(and(ownership, isNotNull(conversations.leadId))),
    db
      .select({ day: dayBucket, count: sql<string>`count(*)` })
      .from(conversations)
      .innerJoin(projects, eq(conversations.projectId, projects.id))
      .where(and(ownership, gte(conversations.createdAt, since)))
      .groupBy(dayBucket),
  ]);

  const conversationCount = Number(convRow?.count ?? 0);
  const converted = Number(convertedRow?.count ?? 0);
  return {
    conversations: conversationCount,
    messages: Number(msgRow?.count ?? 0),
    leads: Number(leadRow?.count ?? 0),
    bookings: Number(bookingRow?.count ?? 0),
    converted,
    conversionRate: conversationCount > 0 ? Math.round((converted / conversationCount) * 100) : 0,
    daily: buildDailySeries(dailyRows),
  };
}

export async function getConversationCountForProject(projectId: number) {
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(conversations)
    .where(eq(conversations.projectId, projectId));
  return Number(row?.count ?? 0);
}
