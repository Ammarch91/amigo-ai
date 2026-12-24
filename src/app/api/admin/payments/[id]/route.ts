import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, paymentVerifications, orders, invoices, subscriptions, notifications } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";
import { appendOrderEvent } from "@/lib/orders";
import { sendEmail } from "@/lib/email";
import { appUrl } from "@/lib/app-url";

const schema = z.object({
  action: z.enum(["verify", "set_status", "add_verification"]),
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

    if (input.action === "verify") {
      if (payment.status === "paid") return fail("This payment is already verified.", 409);

      /* Admin has independently confirmed the payment in Payoneer. */
      await db
        .update(payments)
        .set({
          status: "paid",
          paidAt: payment.paidAt ?? now,
          verifiedAt: now,
          verifiedBy: admin.id,
          verificationSource: "admin_payoneer_check",
          paymentReference: input.paymentReference ?? payment.paymentReference,
          notes: input.notes ?? payment.notes,
          updatedAt: now,
        })
        .where(eq(payments.id, paymentId));

      await db.insert(paymentVerifications).values({
        paymentId,
        source: "admin_payoneer_check",
        reference: input.paymentReference ?? payment.paymentReference,
        notes: input.notes ?? "",
        verifiedBy: admin.id,
      });

      if (payment.invoiceId) {
        await db.update(invoices).set({ status: "paid", paidAt: now, updatedAt: now }).where(eq(invoices.id, payment.invoiceId));
      }
      if (payment.orderId) {
        await db.update(orders).set({ status: "paid", updatedAt: now }).where(eq(orders.id, payment.orderId));
        const orderRow = await db.select().from(orders).where(eq(orders.id, payment.orderId)).limit(1);
        await appendOrderEvent({
          orderId: payment.orderId,
          actorId: admin.id,
          actorRole: "admin",
          type: "payment_verified",
          toStatus: "paid",
          message: `Payment ${payment.transactionId} verified.`,
        });
        if (orderRow[0]?.userId) {
          await db.insert(notifications).values({
            userId: orderRow[0].userId,
            audience: "customer",
            type: "payment_verified",
            title: "Payment verified",
            body: `We verified your payment of ${(payment.amountCents / 100).toFixed(2)} ${payment.currency}. Your project will move forward shortly.`,
            link: `/dashboard/orders/${orderRow[0].orderNumber}`,
          });
        }
        if (orderRow[0]) {
          await sendEmail({
            to: orderRow[0].guestEmail,
            subject: `Payment verified for order ${orderRow[0].orderNumber}`,
            body: [
              `Hi ${orderRow[0].customerName},`,
              "",
              `We verified your payment of ${(payment.amountCents / 100).toFixed(2)} ${payment.currency}.`,
              "Your order has been marked paid and we will start the next steps. You can follow progress in your dashboard.",
              "",
              `Open your dashboard: ${appUrl(`/dashboard/orders/${orderRow[0].orderNumber}`)}`,
            ].join("\n"),
          });
        }
      }
      if (payment.subscriptionId) {
        const sub = await db.select().from(subscriptions).where(eq(subscriptions.id, payment.subscriptionId)).limit(1);
        if (sub[0]) {
          const days = sub[0].billingInterval === "year" ? 365 : 30;
          const next = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
          await db
            .update(subscriptions)
            .set({
              status: "active",
              lastBilledDate: now.toISOString().slice(0, 10),
              nextBillingDate: next.toISOString().slice(0, 10),
              updatedAt: now,
            })
            .where(eq(subscriptions.id, sub[0].id));
        }
      }

      await logAdminAction(admin.id, "payment.verify", "payment", paymentId, {
        transactionId: payment.transactionId,
        amountCents: payment.amountCents,
      });
    }

    if (input.action === "add_verification") {
      await db.insert(paymentVerifications).values({
        paymentId,
        source: "admin_note",
        reference: input.paymentReference ?? null,
        notes: input.notes ?? "",
        verifiedBy: admin.id,
      });
      await db
        .update(payments)
        .set({
          paymentReference: input.paymentReference ?? payment.paymentReference,
          notes: input.notes ?? payment.notes,
          updatedAt: now,
        })
        .where(eq(payments.id, paymentId));
      await logAdminAction(admin.id, "payment.note", "payment", paymentId);
    }

    if (input.action === "set_status") {
      if (!input.status) return fail("Status is required.", 422);
      if (payment.status === "paid" && input.status === "pending") {
        return fail("A verified payment cannot be moved back to pending.", 409);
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
    }

    const updated = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
    return ok(updated[0]);
  } catch (err) {
    return handleError(err);
  }
}
