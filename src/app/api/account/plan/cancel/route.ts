import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications, subscriptions } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getUserPlan } from "@/lib/plans";

export async function POST() {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const user = auth.session.user;

  try {
    const plan = await getUserPlan(user.id);
    if (!plan.subscription || !plan.hasAccess) {
      return fail("You don't have an active plan to cancel.", 409);
    }
    if (plan.status === "cancelled" && plan.accessEndsAt) {
      return fail("Your plan is already scheduled to end.", 409);
    }

    const today = new Date().toISOString().slice(0, 10);
    const nextBilling = plan.subscription.nextBillingDate;
    const accessEndsAt = nextBilling && nextBilling > today ? nextBilling : today;
    const now = new Date();

    await db
      .update(subscriptions)
      .set({
        status: "cancelled",
        cancelledAt: now,
        accessEndsAt,
        updatedAt: now,
      })
      .where(eq(subscriptions.id, plan.subscription.id));

    await Promise.all([
      audit({
        actorId: user.id,
        actorRole: "customer",
        action: "subscription.cancel",
        entityType: "subscription",
        entityId: plan.subscription.id,
        metadata: { plan: plan.planName, accessEndsAt },
      }),
      db.insert(notifications).values([
        {
          userId: user.id,
          audience: "customer",
          type: "subscription_cancelled",
          title: "Plan cancelled",
          body: `Your ${plan.planName} plan won't renew. Access continues until ${accessEndsAt} and you won't be invoiced again.`,
          link: "/dashboard/plan",
        },
        {
          audience: "admin",
          userId: null,
          type: "subscription_cancelled",
          title: `Plan cancelled: ${user.email}`,
          body: `${user.email} cancelled ${plan.planName}. Access ends ${accessEndsAt}.`,
          link: `/admin/customers/${user.id}`,
        },
      ]),
    ]);

    return ok({ status: "cancelled", accessEndsAt });
  } catch (err) {
    return handleError(err);
  }
}
