import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportMessages, supportTickets, notifications } from "@/lib/schema";
import { fail, guardRateLimit, handleError, ok, requireCustomerSession } from "@/lib/api";
import { ticketNumber } from "@/lib/ids";
import { notifyAdmins } from "@/lib/notifications";

export async function GET() {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const tickets = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, auth.session.user.id))
    .orderBy(desc(supportTickets.updatedAt));
  return ok(tickets);
}

const createSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  category: z.enum(["general", "billing", "project", "technical"]).default("general"),
  message: z.string().trim().min(10).max(5000),
});

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const limited = await guardRateLimit(req, `support:${auth.session.user.id}`, 10, 60_000);
  if (limited) return limited;

  try {
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) return fail("Please check the subject and message.", 422);
    const { subject, category, message } = parsed.data;

    const [ticket] = await db
      .insert(supportTickets)
      .values({
        ticketNumber: ticketNumber(),
        userId: auth.session.user.id,
        subject,
        category,
        status: "open",
      })
      .returning();

    await db.insert(supportMessages).values({
      ticketId: ticket!.id,
      authorId: auth.session.user.id,
      authorRole: "customer",
      body: message,
    });

    await notifyAdmins({
      type: "support_request",
      title: `New support request: ${subject}`,
      body: `${auth.session.user.email} opened ${ticket!.ticketNumber}.`,
      link: `/admin/tickets/${ticket!.id}`,
    });

    return ok({ id: ticket!.id, ticketNumber: ticket!.ticketNumber });
  } catch (err) {
    return handleError(err);
  }
}
