import { z } from "zod";
import { fail, guardRateLimit, handleError, ok, requireCustomerSession } from "@/lib/api";
import {
  deleteAllNotifications,
  deleteNotification,
  getCustomerNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const userId = auth.session.user.id;

  try {
    const limited = await guardRateLimit(req, `notifications-list:${userId}`, 120, 60_000);
    if (limited) return limited;

    const [items, unread] = await Promise.all([
      getCustomerNotifications(userId, 20),
      getUnreadNotificationCount(userId),
    ]);
    return ok({ items, unread });
  } catch (err) {
    return handleError(err);
  }
}

const schema = z.object({
  action: z.enum(["read", "read_all", "delete", "delete_all"]),
  id: z.number().int().positive().optional(),
});

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const userId = auth.session.user.id;

  try {
    const limited = await guardRateLimit(req, `notifications-write:${userId}`, 120, 60_000);
    if (limited) return limited;

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a valid action.", 422);

    if (parsed.data.action === "read_all") {
      const marked = await markAllNotificationsRead(userId);
      return ok({ marked });
    }

    if (parsed.data.action === "delete_all") {
      const deleted = await deleteAllNotifications(userId);
      return ok({ deleted });
    }

    if (parsed.data.action === "delete") {
      if (!parsed.data.id) return fail("Choose a notification to delete.", 422);
      const deleted = await deleteNotification(userId, parsed.data.id);
      if (!deleted) return ok({ deleted: 0 });
      return ok({ deleted: 1 });
    }

    if (!parsed.data.id) return fail("Choose a notification to mark as read.", 422);
    const marked = await markNotificationRead(userId, parsed.data.id);
    if (!marked) return ok({ marked: 0 });
    return ok({ marked: 1 });
  } catch (err) {
    return handleError(err);
  }
}
