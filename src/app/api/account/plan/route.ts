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
      return fail("Choose a plan on the order page to start a subscription.", 409, {
        orderUrl: `/order?package=${encodeURIComponent(target.slug)}&billing=month`,
      });
    }

    const sub = plan.subscription;
    const sameActivePlan =
      sub.packageId === target.id &&
      plan.hasAccess &&
      plan.status !== "cancelled";
    if (sameActivePlan) return fail("You're already on this plan.", 409);

    const interval = sub.billingInterval === "year" ? "year" : "month";
    const amountCents = planPriceForInterval(target, interval);
    const now = new Date();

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
        },
      }),
      db.insert(notifications).values([
        {
          userId: user.id,
          audience: "customer",
          type: "subscription_plan_changed",
          title: `Plan changed to ${target.name}`,
          body: `Your plan is now ${priceLabel}. Your next invoice will reflect the new price — nothing is charged automatically.`,
          link: "/dashboard/plan",
        },
        {
          audience: "admin",
          userId: null,
          type: "subscription_plan_changed",
          title: `Plan changed: ${user.email}`,
          body: `${user.email} moved from ${plan.planName} to ${target.name} (${priceLabel}).`,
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
