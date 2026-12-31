import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications, pricingPackages, subscriptions } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { formatMoney } from "@/lib/format";
import {
  getUserPlan,
  planPriceForInterval,
  resolveLimitsFromPackage,
} from "@/lib/plans";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import { syncStripeSubscription } from "@/lib/billing";

const switchSchema = z.object({
  packageId: z.number().int().positive(),
});

export async function PATCH(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const user = auth.session.user;

  try {
    const parsed = switchSchema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a plan to switch to.", 422);

    const rows = await db
      .select()
      .from(pricingPackages)
      .where(
        and(
          eq(pricingPackages.id, parsed.data.packageId),
          isNull(pricingPackages.serviceId),
          eq(pricingPackages.isPublished, true),
        ),
      )
      .limit(1);
    const target = rows[0];
    if (!target) return fail("That plan is no longer available.", 404);

    const plan = await getUserPlan(user.id);
    if (!plan.subscription) {
      return fail("Start a subscription before switching plans.", 409, {
        planUrl: "/dashboard/plan",
      });
    }

    const sub = plan.subscription;
    const resuming = plan.status === "cancelled";
    const sameActivePlan =
      sub.packageId === target.id &&
      plan.hasAccess &&
      plan.status !== "cancelled";
    if (sameActivePlan) return fail("You're already on this plan.", 409);

    const interval = sub.billingInterval === "year" ? "year" : "month";
    const amountCents = planPriceForInterval(target, interval);
    const now = new Date();

    if (sub.stripeSubscriptionId && stripeConfigured()) {
      const stripe = getStripe();
      const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId, {
        expand: ["items.data.price.product"],
      });
      const item = stripeSub.items.data[0];
      if (!item) {
        return fail("We couldn't update your subscription. Please contact support.", 409);
      }
      const productId =
        typeof item.price.product === "string" ? item.price.product : item.price.product.id;

      await stripe.subscriptions.update(sub.stripeSubscriptionId, {
        items: [
          {
            id: item.id,
            price_data: {
              currency: target.currency.toLowerCase(),
              product: productId,
              unit_amount: amountCents,
              recurring: { interval },
            },
          },
        ],
        proration_behavior: "create_prorations",
        // A scheduled cancellation must be undone here, otherwise Stripe would
        // still end the plan at period end even though the customer resumed it.
        cancel_at_period_end: false,
        metadata: {
          ...stripeSub.metadata,
          packageId: String(target.id),
          billingInterval: interval,
        },
      });
      await syncStripeSubscription(sub.stripeSubscriptionId);
    } else {
      await db
        .update(subscriptions)
        .set({
          packageId: target.id,
          serviceId: null,
          amountCents,
          currency: target.currency,
          status: "active",
          cancelledAt: null,
          accessEndsAt: null,
          updatedAt: now,
        })
        .where(eq(subscriptions.id, sub.id));
    }

    const resolved = resolveLimitsFromPackage(target);
    const priceLabel = `${formatMoney(amountCents, target.currency)} / ${interval}`;

    await Promise.all([
      audit({
        actorId: user.id,
        actorRole: "customer",
        action: "subscription.plan_change",
        entityType: "subscription",
        entityId: sub.id,
        metadata: {
          fromPackageId: sub.packageId,
          fromPlan: plan.planName,
          toPackageId: target.id,
          toPlan: target.name,
          interval,
          amountCents,
          resumed: resuming,
        },
      }),
      db.insert(notifications).values([
        {
          userId: user.id,
          audience: "customer",
          type: "subscription_plan_changed",
          title: resuming ? "Plan resumed" : `Plan changed to ${target.name}`,
          body: resuming
            ? `Your ${target.name} plan (${priceLabel}) will renew automatically again.`
            : `Your plan is now ${priceLabel}. Any difference is prorated to your saved card on your next invoice.`,
          link: "/dashboard/plan",
        },
        {
          audience: "admin",
          userId: null,
          type: "subscription_plan_changed",
          title: resuming
            ? `Plan resumed: ${user.email}`
            : `Plan changed: ${user.email}`,
          body: resuming
            ? `${user.email} resumed ${target.name}.`
            : `${user.email} moved from ${plan.planName} to ${target.name} (${priceLabel}).`,
          link: `/admin/customers/${user.id}`,
        },
      ]),
    ]);

    return ok({
      packageId: target.id,
      planName: target.name,
      planSlug: target.slug,
      amountCents,
      currency: target.currency,
      status: "active",
      limits: resolved.limits,
      features: resolved.features,
    });
  } catch (err) {
    return handleError(err);
  }
}
