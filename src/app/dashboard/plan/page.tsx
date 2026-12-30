import { asc, desc, eq, isNull, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders, payments, pricingPackages } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { CreditCard } from "lucide-react";
import { PageHeader } from "@/components/ui-blocks";
import {
  PlanOverview,
  type CurrentPlanState,
  type PlanChoice,
  type PlanHistoryRow,
} from "@/components/plan-overview";
import {
  getAssistantCount,
  getMonthlyConversationCount,
  getUserPlan,
  getWebhookCountForUser,
  resolveLimitsFromPackage,
} from "@/lib/plans";
import { titleCase } from "@/lib/format";
import { getLeadRescueUsageForUser } from "@/lib/lead-rescue";

export const metadata = { title: "Plan & usage" };

export default async function MyPlanPage() {
  const session = await getSession();
  const userId = session!.user.id;

  const [plan, packages, assistants, conversations, webhooks, rescue, paymentRows] =
    await Promise.all([
    getUserPlan(userId),
    db
      .select()
      .from(pricingPackages)
      .where(and(eq(pricingPackages.isPublished, true), isNull(pricingPackages.serviceId)))
      .orderBy(asc(pricingPackages.sortOrder), asc(pricingPackages.id))
      .limit(3),
    getAssistantCount(userId),
    getMonthlyConversationCount(userId),
    getWebhookCountForUser(userId),
    getLeadRescueUsageForUser(userId),
    db
      .select({
        payment: payments,
        orderNumber: orders.orderNumber,
        packageName: pricingPackages.name,
      })
      .from(payments)
      .leftJoin(orders, eq(payments.orderId, orders.id))
      .leftJoin(pricingPackages, eq(orders.packageId, pricingPackages.id))
      .where(eq(payments.userId, userId))
      .orderBy(desc(payments.createdAt))
      .limit(20),
  ]);

  const plans: PlanChoice[] = packages.map((pkg) => {
    const resolved = resolveLimitsFromPackage(pkg);
    const monthly = pkg.monthlyPriceCents > 0 ? pkg.monthlyPriceCents : pkg.priceCents;
    const yearly = pkg.yearlyPriceCents > 0 ? pkg.yearlyPriceCents : monthly * 12;
    return {
      id: pkg.id,
      slug: pkg.slug,
      name: pkg.name,
      description: pkg.description || pkg.tagline,
      monthlyPriceCents: monthly,
      yearlyPriceCents: yearly,
      currency: pkg.currency,
      features: pkg.features,
      isFeatured: pkg.isFeatured,
      sortOrder: pkg.sortOrder,
      limits: resolved.limits,
      featureFlags: resolved.features,
    };
  });

  const sub = plan.subscription;
  const today = new Date().toISOString().slice(0, 10);
  const projectedAccessEnd =
    sub?.status === "cancelled" && sub.accessEndsAt
      ? sub.accessEndsAt
      : (sub?.nextBillingDate ?? today);

  const current: CurrentPlanState = {
    status: plan.status,
    hasAccess: plan.hasAccess,
    planName: plan.planName,
    planSlug: plan.planSlug,
    packageId: plan.packageRow?.id ?? null,
    subscriptionNumber: sub?.subscriptionNumber ?? null,
    amountCents: sub?.amountCents ?? 0,
    currency: sub?.currency ?? "USD",
    interval: sub?.billingInterval === "year" ? "year" : "month",
    nextBillingDate: sub?.nextBillingDate ?? null,
    startDate: sub?.startDate ?? null,
    cancelledAt: sub?.cancelledAt ? sub.cancelledAt.toISOString() : null,
    accessEndsAt: sub?.accessEndsAt ?? null,
    projectedAccessEnd,
    limits: plan.limits,
    features: plan.features,
    grandfather: plan.grandfather,
    paymentMethodBrand: sub?.paymentMethodBrand ?? null,
    paymentMethodLast4: sub?.paymentMethodLast4 ?? null,
  };

  const history: PlanHistoryRow[] = paymentRows.map(({ payment, orderNumber, packageName }) => ({
    id: payment.id,
    date: (payment.paidAt ?? payment.createdAt).toISOString(),
    product:
      packageName ??
      (payment.orderId ? `Order ${orderNumber ?? payment.orderId}` : "Subscription payment"),
    amountCents: payment.amountCents,
    currency: payment.currency,
    method: payment.method ? titleCase(payment.method) : "Card",
    status: payment.status,
    href: null,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Plan & usage"
        icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
        description="Manage your subscription, see what's included and track your usage each month."
      />
      <PlanOverview
        initialCurrent={current}
        plans={plans}
        usage={{ assistants, conversations, webhooks, leadRescue: rescue }}
        history={history}
      />
    </div>
  );
}
