import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { subscriptions, invoices, invoiceItems, payments, notifications } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";
import { buildPaymentRequest, paymentInstructionsBlock } from "@/lib/payoneer";
import { invoiceNumber, transactionId } from "@/lib/ids";
import { getSettings } from "@/lib/settings";
import { addDays, format } from "date-fns";

const schema = z.object({
  action: z.enum(["set_status", "generate_invoice", "cancel"]),
  status: z.enum(["active", "past_due", "cancelled", "expired", "trialing"]).optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  const admin = auth.session.user;

  try {
    const { id } = await context.params;
    const subId = Number(id);
    if (!Number.isFinite(subId)) return fail("Invalid subscription.", 400);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Invalid request.", 422);
    const input = parsed.data;

    const rows = await db.select().from(subscriptions).where(eq(subscriptions.id, subId)).limit(1);
    const sub = rows[0];
    if (!sub) return fail("Subscription not found.", 404);

    const now = new Date();

    if (input.action === "cancel") {
      await db
        .update(subscriptions)
        .set({ status: "cancelled", cancelledAt: now, accessEndsAt: null, updatedAt: now })
        .where(eq(subscriptions.id, subId));
      await db.insert(notifications).values({
        userId: sub.userId,
        audience: "customer",
        type: "subscription_cancelled",
        title: "Subscription cancelled",
        body: `Your recurring plan ${sub.subscriptionNumber} has been cancelled.`,
        link: "/dashboard/plan",
      });
      await logAdminAction(admin.id, "subscription.cancel", "subscription", subId);
      return ok({ cancelled: true });
    }

    if (input.action === "set_status") {
      if (!input.status) return fail("Status is required.", 422);
      await db
        .update(subscriptions)
        .set({
          status: input.status,
          ...(input.status === "active"
            ? { cancelledAt: null, accessEndsAt: null }
            : {}),
          ...(input.status === "cancelled" ? { accessEndsAt: null } : {}),
          updatedAt: now,
        })
        .where(eq(subscriptions.id, subId));
      await logAdminAction(admin.id, "subscription.set_status", "subscription", subId, { to: input.status });
      return ok({ updated: true });
    }

    if (input.action === "generate_invoice") {
      if (["cancelled", "expired"].includes(sub.status)) {
        return fail("This subscription is no longer active.", 409);
      }
      const settings = await getSettings();
      const request = await buildPaymentRequest({
        amountCents: sub.amountCents,
        currency: sub.currency,
      });
      const due = addDays(now, 7);

      const [invoice] = await db
        .insert(invoices)
        .values({
          invoiceNumber: invoiceNumber(settings.invoicePrefix || "BF"),
          userId: sub.userId,
          orderId: sub.orderId,
          subscriptionId: sub.id,
          status: "awaiting_payment",
          currency: sub.currency,
          issueDate: format(now, "yyyy-MM-dd"),
          dueDate: format(due, "yyyy-MM-dd"),
          subtotalCents: sub.amountCents,
          totalCents: sub.amountCents,
          paymentInstructions: paymentInstructionsBlock(
            request,
            `Recurring invoice ${sub.subscriptionNumber}`,
          ),
          notes: "Recurring service invoice. Billed manually — payment must be verified after receipt.",
        })
        .returning();

      await db.insert(invoiceItems).values({
        invoiceId: invoice!.id,
        description: `Recurring service — ${sub.subscriptionNumber} (${sub.billingInterval})`,
        quantity: 1,
        unitPriceCents: sub.amountCents,
        amountCents: sub.amountCents,
        serviceId: sub.serviceId,
        packageId: sub.packageId,
      });

      await db.insert(payments).values({
        transactionId: transactionId(),
        orderId: sub.orderId,
        invoiceId: invoice!.id,
        subscriptionId: sub.id,
        userId: sub.userId,
        amountCents: sub.amountCents,
        currency: sub.currency,
        provider: "payoneer",
        paymentType: "recurring",
        paymentReference: request.reference,
        status: "pending",
        notes: "Recurring invoice payment request issued (manual collection).",
      });

      const next = new Date(now);
      if (sub.billingInterval === "year") next.setUTCFullYear(next.getUTCFullYear() + 1);
      else next.setUTCMonth(next.getUTCMonth() + 1);

      await db
        .update(subscriptions)
        .set({
          lastBilledDate: format(now, "yyyy-MM-dd"),
          nextBillingDate: format(next, "yyyy-MM-dd"),
          updatedAt: now,
        })
        .where(eq(subscriptions.id, sub.id));

      await db.insert(notifications).values({
        userId: sub.userId,
        audience: "customer",
        type: "payment_request",
        title: `Invoice ${invoice!.invoiceNumber} is ready`,
        body: `Your recurring invoice is ready. Pay via Payoneer using reference ${request.reference}.`,
        link: `/dashboard/invoices/${invoice!.id}`,
      });

      await logAdminAction(admin.id, "subscription.generate_invoice", "subscription", subId, {
        invoiceId: invoice!.id,
      });

      return ok({ invoiceId: invoice!.id, paymentReference: request.reference });
    }

    return ok({ updated: true });
  } catch (err) {
    return handleError(err);
  }
}
