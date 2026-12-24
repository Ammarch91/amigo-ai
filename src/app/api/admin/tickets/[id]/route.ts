import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportTickets, supportMessages, notifications } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";

const schema = z.object({
  action: z.enum(["reply", "set_status", "internal_note"]),
  body: z.string().trim().max(5000).optional(),
  status: z.enum(["open", "in_progress", "waiting_for_customer", "resolved", "closed"]).optional(),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const { id } = await context.params;
    const ticketId = Number(id);
    if (!Number.isFinite(ticketId)) return fail("Invalid ticket.", 400);

    const rows = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
    const ticket = rows[0];
    if (!ticket) return fail("Ticket not found.", 404);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Invalid request.", 422);
    const input = parsed.data;

    if (input.action === "reply") {
      if (!input.body || input.body.length < 2) return fail("Write a reply first.", 422);
      await db.insert(supportMessages).values({
        ticketId,
        authorId: auth.session.user.id,
        authorRole: "admin",
        body: input.body,
      });
      await db
        .update(supportTickets)
        .set({ status: "waiting_for_customer", updatedAt: new Date() })
        .where(eq(supportTickets.id, ticketId));
      await db.insert(notifications).values({
        userId: ticket.userId,
        audience: "customer",
        type: "support_reply",
        title: `Support replied to ${ticket.ticketNumber}`,
        body: ticket.subject,
        link: `/dashboard/support/${ticket.id}`,
      });
    }

    if (input.action === "internal_note") {
      if (!input.body || input.body.length < 2) return fail("Write a note first.", 422);
      await db.insert(supportMessages).values({
        ticketId,
        authorId: auth.session.user.id,
        authorRole: "admin",
        body: input.body,
        isInternal: true,
      });
      await db.update(supportTickets).set({ updatedAt: new Date() }).where(eq(supportTickets.id, ticketId));
    }

    if (input.action === "set_status") {
      if (!input.status) return fail("Status is required.", 422);
      await db
        .update(supportTickets)
        .set({ status: input.status, updatedAt: new Date() })
        .where(eq(supportTickets.id, ticketId));
    }

    await logAdminAction(auth.session.user.id, `ticket.${input.action}`, "ticket", ticketId);
    return ok({ updated: true });
  } catch (err) {
    return handleError(err);
  }
}
