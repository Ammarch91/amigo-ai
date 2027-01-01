import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "./db";
import { notifications, user } from "./schema";

export type NotificationAudience = "customer" | "admin";

type NotifyInput = {
  audience: NotificationAudience;
  userId?: string | null;
  type: string;
  title: string;
  body?: string;
  link?: string;
};

export type CustomerNotification = {
  id: number;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

/**
 * Only in-app paths are allowed as notification links. Anything absolute,
 * protocol-relative or containing control characters is dropped so a stored
 * notification can never become an open redirect.
 */
export function safeNotificationLink(link: string | null | undefined): string | null {
  const value = (link ?? "").trim();
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (/[\s\\]/.test(value)) return null;
  return value.slice(0, 300);
}

function normalize(input: NotifyInput) {
  return {
    userId: input.userId ?? null,
    audience: input.audience,
    type: input.type.trim().slice(0, 60) || "system",
    title: input.title.trim().slice(0, 200) || "Update",
    body: (input.body ?? "").trim().slice(0, 2000),
    link: safeNotificationLink(input.link),
  };
}

export async function notify(input: NotifyInput) {
  await db.insert(notifications).values(normalize(input));
}

export async function notifyAdmins(input: Omit<NotifyInput, "audience" | "userId">) {
  await db.insert(notifications).values({ ...normalize({ ...input, audience: "admin" }) });
}

/**
 * Inserts at most one notification of `type` per user within `withinMinutes`,
 * so a retried action (e.g. repeated domain verification) does not spam the
 * bell. Returns true when a row was created.
 */
export async function notifyOnce(
  input: NotifyInput & { withinMinutes?: number },
): Promise<boolean> {
  const userId = input.userId ?? null;
  const minutes = input.withinMinutes ?? 720;
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        userId ? eq(notifications.userId, userId) : isNull(notifications.userId),
        eq(notifications.audience, input.audience),
        eq(notifications.type, input.type),
        sql`${notifications.createdAt} > now() - (${minutes} * interval '1 minute')`,
      ),
    )
    .limit(1);
  if (rows.length > 0) return false;
  await notify(input);
  return true;
}

/** Fan-out used by the admin announcement form. Admins are skipped. */
export async function broadcastToCustomers(input: {
  title: string;
  body?: string;
  link?: string;
  type?: string;
}): Promise<number> {
  const recipients = await db
    .select({ id: user.id })
    .from(user)
    .where(sql`coalesce(${user.role}, '') <> 'admin'`);
  if (recipients.length === 0) return 0;

  const base = normalize({
    audience: "customer",
    type: input.type ?? "announcement",
    title: input.title,
    body: input.body,
    link: input.link,
  });
  const chunkSize = 500;
  for (let index = 0; index < recipients.length; index += chunkSize) {
    const chunk = recipients.slice(index, index + chunkSize);
    await db
      .insert(notifications)
      .values(chunk.map((recipient) => ({ ...base, userId: recipient.id })));
  }
  return recipients.length;
}

export async function getCustomerNotifications(
  userId: string,
  limit = 20,
): Promise<CustomerNotification[]> {
  const rows = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      link: notifications.link,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.audience, "customer")))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const rows = await db
    .select({ count: sql<string>`count(*)` })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.audience, "customer"),
        isNull(notifications.readAt),
      ),
    );
  return Number(rows[0]?.count ?? 0);
}

export async function markNotificationRead(userId: string, id: number): Promise<boolean> {
  const rows = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.id, id),
        eq(notifications.userId, userId),
        eq(notifications.audience, "customer"),
        isNull(notifications.readAt),
      ),
    )
    .returning({ id: notifications.id });
  return rows.length > 0;
}

export async function markAllNotificationsRead(userId: string): Promise<number> {
  const rows = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.audience, "customer"),
        isNull(notifications.readAt),
      ),
    )
    .returning({ id: notifications.id });
  return rows.length;
}

export async function deleteNotification(userId: string, id: number): Promise<boolean> {
  const rows = await db
    .delete(notifications)
    .where(
      and(
        eq(notifications.id, id),
        eq(notifications.userId, userId),
        eq(notifications.audience, "customer"),
      ),
    )
    .returning({ id: notifications.id });
  return rows.length > 0;
}

export async function deleteAllNotifications(userId: string): Promise<number> {
  const rows = await db
    .delete(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.audience, "customer")))
    .returning({ id: notifications.id });
  return rows.length;
}
