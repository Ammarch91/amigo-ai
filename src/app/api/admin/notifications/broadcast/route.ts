import { z } from "zod";
import { fail, guardRateLimit, handleError, logAdminAction, ok, requireAdminSession } from "@/lib/api";
import { broadcastToCustomers, safeNotificationLink } from "@/lib/notifications";

const schema = z.object({
  title: z.string().trim().min(3, "Add a short title.").max(120),
  body: z.string().trim().max(600).default(""),
  link: z.string().trim().max(300).default(""),
});

/** Sends an in-app announcement to every customer's notification bell. */
export async function POST(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;

  try {
    const limited = await guardRateLimit(req, `announcement:${auth.session.user.id}`, 10, 60_000);
    if (limited) return limited;

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check the announcement and try again.", 422);
    }

    const link = parsed.data.link ? safeNotificationLink(parsed.data.link) : null;
    if (parsed.data.link && !link) {
      return fail("The link must be an in-app path such as /dashboard/plan.", 422);
    }

    const sent = await broadcastToCustomers({
      title: parsed.data.title,
      body: parsed.data.body,
      link: link ?? undefined,
    });
    await logAdminAction(
      auth.session.user.id,
      "notifications.broadcast",
      "notifications",
      "all-customers",
    );
    return ok({ sent });
  } catch (err) {
    return handleError(err);
  }
}
