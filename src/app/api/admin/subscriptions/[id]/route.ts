import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { subscriptions, notifications } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import { syncStripeSubscription } from "@/lib/billing";
import { format } from "date-fns";

const schema = z.object({
  action: z.enum(["set_status", "cancel", "end_trial", "extend_trial"]),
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

    return ok({ updated: true });
  } catch (err) {
    return handleError(err);
  }
}
