import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, paymentVerifications, orders, invoices } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";
import { appendOrderEvent } from "@/lib/orders";

const schema = z.object({
  action: z.enum(["set_status"]),
  status: z.enum(["pending", "awaiting_verification", "processing", "paid", "failed", "refunded", "partially_refunded"]).optional(),
  paymentReference: z.string().max(200).optional(),
  notes: z.string().max(2000).optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  const admin = auth.session.user;

  try {
    const { id } = await context.params;
    const paymentId = Number(id);
    if (!Number.isFinite(paymentId)) return fail("Invalid payment.", 400);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Please check the request and try again.", 422);
    const input = parsed.data;

    const rows = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
    const payment = rows[0];
    if (!payment) return fail("Payment not found.", 404);

    const now = new Date();

    if (!input.status) return fail("Status is required.", 422);
    if (payment.status === "paid" && input.status === "pending") {
      return fail("A paid payment cannot be moved back to pending.", 409);
    }

    await db
      .update(payments)
      .set({
        status: input.status,
        notes: input.notes ?? payment.notes,
        paidAt: input.status === "paid" ? payment.paidAt ?? now : payment.paidAt,
        verifiedAt: input.status === "paid" ? now : payment.verifiedAt,
        verifiedBy: input.status === "paid" ? admin.id : payment.verifiedBy,
        verificationSource: input.status === "paid" ? "admin_manual" : payment.verificationSource,
        updatedAt: now,
      })
      .where(eq(payments.id, paymentId));

    await db.insert(paymentVerifications).values({
      paymentId,
      source: "admin_status_change",
      reference: input.paymentReference ?? payment.paymentReference,
      notes: `Status changed from ${payment.status} to ${input.status}. ${input.notes ?? ""}`.trim(),
      verifiedBy: admin.id,
    });

    if (input.status === "refunded" && payment.orderId) {
      await db.update(orders).set({ status: "refunded", updatedAt: now }).where(eq(orders.id, payment.orderId));
      await appendOrderEvent({
        orderId: payment.orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "payment_refunded",
        toStatus: "refunded",
        message: "Payment marked as refunded.",
      });
    }
    if (input.status === "paid" && payment.orderId) {
      await db.update(orders).set({ status: "paid", updatedAt: now }).where(eq(orders.id, payment.orderId));
    }
    if (input.status === "paid" && payment.invoiceId) {
      await db.update(invoices).set({ status: "paid", paidAt: now, updatedAt: now }).where(eq(invoices.id, payment.invoiceId));
    }

    await logAdminAction(admin.id, "payment.set_status", "payment", paymentId, {
      from: payment.status,
      to: input.status,
    });

    const updated = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
    return ok(updated[0]);
  } catch (err) {
    return handleError(err);
  }
}
