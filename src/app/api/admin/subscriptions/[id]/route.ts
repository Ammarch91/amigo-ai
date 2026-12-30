import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { subscriptions, invoices, invoiceItems, payments, notifications } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";
import { buildPaymentRequest, paymentInstructionsBlock } from "@/lib/payoneer";
import { invoiceNumber, transactionId } from "@/lib/ids";
import { getSettings } from "@/lib/settings";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import { syncStripeSubscription } from "@/lib/billing";
import { addDays, format } from "date-fns";

const schema = z.object({
  action: z.enum(["set_status", "generate_invoice", "cancel", "end_trial", "extend_trial"]),
  status: z.enum(["active", "past_due", "cancelled", "expired", "trialing"]).optional(),
  days: z.number().int().min(1).max(365).optional(),
});

async function notifyStripe(
  userId: string,
  type: string,
  title: string,
  body: string,
) {
  await db.insert(notifications).values({
    userId,
    audience: "customer",
    type,
    title,
    body,
    link: "/dashboard/plan",
  });
}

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
      if (sub.stripeSubscriptionId && stripeConfigured()) {
        const stripe = getStripe();
        await stripe.subscriptions.update(sub.stripeSubscriptionId, {
          cancel_at_period_end: true,
        });
        const synced = await syncStripeSubscription(sub.stripeSubscriptionId);
        await notifyStripe(
          sub.userId,
          "subscription_cancelled",
          "Subscription will end at period end",
          `Your plan ${sub.subscriptionNumber} has been scheduled to cancel. Access continues until ${synced?.accessEndsAt ?? "the end of the billing period"}.`,
        );
        await logAdminAction(admin.id, "subscription.cancel", "subscription", subId, {
          provider: "stripe",
          accessEndsAt: synced?.accessEndsAt ?? null,
        });
        return ok({ cancelled: true, accessEndsAt: synced?.accessEndsAt ?? null });
      }

      await db
        .update(subscriptions)
        .set({ status: "cancelled", cancelledAt: now, accessEndsAt: null, updatedAt: now })
        .where(eq(subscriptions.id, subId));
      await notifyStripe(
        sub.userId,
        "subscription_cancelled",
        "Subscription cancelled",
        `Your recurring plan ${sub.subscriptionNumber} has been cancelled.`,
      );
      await logAdminAction(admin.id, "subscription.cancel", "subscription", subId);
      return ok({ cancelled: true });
    }

    if (input.action === "end_trial" || input.action === "extend_trial") {
      if (!sub.stripeSubscriptionId || !stripeConfigured()) {
        return fail("Only Stripe-managed subscriptions can have their trial changed.", 409);
      }
      const stripe = getStripe();

      if (input.action === "end_trial") {
        await stripe.subscriptions.update(sub.stripeSubscriptionId, { trial_end: "now" });
        const synced = await syncStripeSubscription(sub.stripeSubscriptionId);
        await notifyStripe(
          sub.userId,
          "trial_ended",
          "Your trial has ended",
          "Your free trial was ended by our team. Your saved card will be charged for the subscription.",
        );
        await logAdminAction(admin.id, "subscription.end_trial", "subscription", subId, {
          status: synced?.status ?? null,
        });
        return ok({ ended: true, status: synced?.status ?? null });
      }

      const days = input.days ?? 14;
      const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
      const nowSec = Math.floor(Date.now() / 1000);
      const base = Math.max(stripeSub.trial_end ?? nowSec, nowSec);
      const newTrialEnd = base + days * 86_400;
      await stripe.subscriptions.update(sub.stripeSubscriptionId, { trial_end: newTrialEnd });
      const synced = await syncStripeSubscription(sub.stripeSubscriptionId);
      const until = format(new Date(newTrialEnd * 1000), "yyyy-MM-dd");
      await notifyStripe(
        sub.userId,
        "trial_extended",
        "Your trial was extended",
        `Your free trial for ${sub.subscriptionNumber} now runs until ${until}.`,
      );
      await logAdminAction(admin.id, "subscription.extend_trial", "subscription", subId, {
        days,
        trialEnd: newTrialEnd,
      });
      return ok({ extended: true, days, trialEnd: newTrialEnd, accessEndsAt: synced?.accessEndsAt ?? null });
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
      const taxRateBps = settings.taxEnabled ? settings.taxRateBps : 0;
      const taxCents = Math.round((sub.amountCents * taxRateBps) / 10000);
      const totalCents = sub.amountCents + taxCents;
      const request = await buildPaymentRequest({
        amountCents: totalCents,
        currency: sub.currency,
      });
      const due = addDays(now, 7);

      const [invoice] = await db
        .insert(invoices)
        .values({
          invoiceNumber: invoiceNumber(settings.invoicePrefix || "AM"),
          userId: sub.userId,
          orderId: sub.orderId,
          subscriptionId: sub.id,
          status: "awaiting_payment",
          currency: sub.currency,
          issueDate: format(now, "yyyy-MM-dd"),
          dueDate: format(due, "yyyy-MM-dd"),
          subtotalCents: sub.amountCents,
          taxRateBps,
          taxCents,
          totalCents,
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
        amountCents: totalCents,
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
