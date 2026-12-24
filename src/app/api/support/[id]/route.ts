import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportMessages, supportTickets } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { notifyAdmins } from "@/lib/notifications";

const schema = z.object({ body: z.string().trim().min(2).max(5000) });

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    const ticketId = Number(id);
    if (!Number.isFinite(ticketId)) return fail("Invalid ticket.", 400);

    const rows = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
    const ticket = rows[0];
    if (!ticket || ticket.userId !== auth.session.user.id) return fail("Ticket not found.", 404);
    if (ticket.status === "closed") return fail("This ticket is closed.", 409);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Write a message first.", 422);

    await db.insert(supportMessages).values({
      ticketId,
      authorId: auth.session.user.id,
      authorRole: "customer",
      body: parsed.data.body,
    });

    await db
      .update(supportTickets)
      .set({ status: "open", updatedAt: new Date() })
      .where(eq(supportTickets.id, ticketId));

    await notifyAdmins({
      type: "support_reply",
      title: `Customer replied on ${ticket.ticketNumber}`,
      body: ticket.subject,
      link: `/admin/tickets/${ticket.id}`,
    });

    return ok({ replied: true });
  } catch (err) {
    return handleError(err);
  }
}
