import { z } from "zod";
import { eq, and, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders, invoices, payments, paymentVerifications, user as users } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";
import { transactionId } from "@/lib/ids";
import { appendOrderEvent } from "@/lib/orders";

export async function POST(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  const admin = auth.session.user;

  try {
    const body = await req.json();
    const parsed = z
      .object({
        orderId: z.number().int().positive().nullable().optional(),
        invoiceId: z.number().int().positive().nullable().optional(),
        amountCents: z.number().int().positive(),
        currency: z.string().length(3).default("USD"),
        paymentType: z.enum(["one_time", "recurring"]).default("one_time"),
        method: z.string().max(80).optional(),
        paymentReference: z.string().max(200).optional(),
        notes: z.string().max(2000).optional(),
        paidAt: z.string().optional(),
      })
      .safeParse(body);
    if (!parsed.success) return fail("Please check the payment details.", 422);
    const input = parsed.data;

    let userId: string | null = null;
    if (input.orderId) {
      const rows = await db.select().from(orders).where(eq(orders.id, input.orderId)).limit(1);
      if (!rows[0]) return fail("Order not found.", 404);
      userId = rows[0].userId;
    }
    if (input.invoiceId) {
      const rows = await db.select().from(invoices).where(eq(invoices.id, input.invoiceId)).limit(1);
      if (!rows[0]) return fail("Invoice not found.", 404);
      userId = userId ?? rows[0].userId;
    }

    const [payment] = await db
      .insert(payments)
      .values({
        transactionId: transactionId(),
        orderId: input.orderId ?? null,
        invoiceId: input.invoiceId ?? null,
        userId,
        amountCents: input.amountCents,
        currency: input.currency,
        provider: "payoneer",
        paymentType: input.paymentType,
        method: input.method ?? "payoneer",
        paymentReference: input.paymentReference ?? null,
        status: "paid",
        verificationSource: "admin_manual",
        verifiedBy: admin.id,
        verifiedAt: new Date(),
        paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
        notes: input.notes ?? "",
      })
      .returning();

    await db.insert(paymentVerifications).values({
      paymentId: payment!.id,
      source: "admin_manual",
      reference: input.paymentReference ?? null,
      notes: input.notes ?? "",
      verifiedBy: admin.id,
    });

    if (input.invoiceId) {
      await db
        .update(invoices)
        .set({ status: "paid", paidAt: new Date(), updatedAt: new Date() })
        .where(eq(invoices.id, input.invoiceId));
    }
    if (input.orderId) {
      await db
        .update(orders)
        .set({ status: "paid", updatedAt: new Date() })
        .where(eq(orders.id, input.orderId));
      await appendOrderEvent({
        orderId: input.orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "payment_recorded",
        toStatus: "paid",
        message: `Payment verified and recorded: ${(input.amountCents / 100).toFixed(2)} ${input.currency}.`,
      });
    }

    await logAdminAction(admin.id, "payment.record_manual", "payment", payment!.id, {
      amountCents: input.amountCents,
      orderId: input.orderId,
    });

    return ok(payment);
  } catch (err) {
    return handleError(err);
  }
}
