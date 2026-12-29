import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { addDays, format } from "date-fns";
import { db } from "@/lib/db";
import {
  customerProfiles,
  invoiceItems,
  invoices,
  notifications,
  payments,
  pricingPackages,
  subscriptions,
} from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { formatMoney } from "@/lib/format";
import {
  getUserPlan,
  planPriceForInterval,
  resolveLimitsFromPackage,
} from "@/lib/plans";
import { buildPaymentRequest, paymentInstructionsBlock } from "@/lib/payoneer";
import { invoiceNumber, subscriptionNumber, transactionId } from "@/lib/ids";
import { getSettings } from "@/lib/settings";

const TRIAL_DAYS = 14;

const schema = z.object({
  packageId: z.number().int().positive(),
  billingInterval: z.enum(["month", "year"]).default("month"),
});

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const user = auth.session.user;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a plan to start.", 422);
    const { packageId, billingInterval } = parsed.data;

    const rows = await db
      .select()
      .from(pricingPackages)
      .where(
        and(
          eq(pricingPackages.id, packageId),
          isNull(pricingPackages.serviceId),
          eq(pricingPackages.isPublished, true),
        ),
      )
      .limit(1);
    const target = rows[0];
    if (!target) return fail("That plan is no longer available.", 404);

    const plan = await getUserPlan(user.id);
    if (plan.hasAccess) {
      return fail(
        "You already have an active plan. Change plans from your current plan instead.",
        409,
        { planUrl: "/dashboard/plan" },
      );
    }

    const now = new Date();
    const trialEnd = addDays(now, TRIAL_DAYS);
    const trialEndStr = format(trialEnd, "yyyy-MM-dd");
    const startDateStr = format(now, "yyyy-MM-dd");
    const amountCents = planPriceForInterval(target, billingInterval);
    const settings = await getSettings();

    const [sub] = await db
      .insert(subscriptions)
      .values({
        subscriptionNumber: subscriptionNumber(settings.orderPrefix || "BF"),
        userId: user.id,
        packageId: target.id,
        serviceId: null,
        amountCents,
        currency: target.currency,
        billingInterval,
        collectionMode: "manual_invoiced",
        status: "trialing",
        startDate: startDateStr,
        nextBillingDate: trialEndStr,
        accessEndsAt: trialEndStr,
      })
      .returning();

    // Issue the first Payoneer invoice right away so payment can be collected
    // and verified. The trial keeps access on until it is paid (or lapses).
    const profileRows = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.userId, user.id))
      .limit(1);
    const profile = profileRows[0] ?? null;

    const request = await buildPaymentRequest({
      amountCents,
      currency: target.currency,
    });
    const due = addDays(now, 7);

    const [invoice] = await db
      .insert(invoices)
      .values({
        invoiceNumber: invoiceNumber(settings.invoicePrefix || "BF"),
        userId: user.id,
        subscriptionId: sub!.id,
        status: "awaiting_payment",
        currency: target.currency,
        billingName: profile?.businessName || user.name || user.email,
        billingEmail: user.email,
        billingAddress: [profile?.businessName, profile?.country].filter(Boolean).join(", "),
        issueDate: startDateStr,
        dueDate: format(due, "yyyy-MM-dd"),
        subtotalCents: amountCents,
        totalCents: amountCents,
        paymentInstructions: paymentInstructionsBlock(
          request,
          `${target.name} plan — ${sub!.subscriptionNumber}`,
        ),
        notes: `${target.name} subscription. ${TRIAL_DAYS}-day free trial is active — pay to keep access after the trial.`,
      })
      .returning();

    await db.insert(invoiceItems).values({
      invoiceId: invoice!.id,
      description: `${target.name} plan — first ${billingInterval === "year" ? "year" : "month"}`,
      quantity: 1,
      unitPriceCents: amountCents,
      amountCents,
      packageId: target.id,
    });

    await db.insert(payments).values({
      transactionId: transactionId(),
      invoiceId: invoice!.id,
      subscriptionId: sub!.id,
      userId: user.id,
      amountCents,
      currency: target.currency,
      provider: "payoneer",
      paymentType: "recurring",
      paymentReference: request.reference,
      status: "pending",
      notes: "Subscription invoice issued. Awaiting customer payment via Payoneer.",
    });

    const resolved = resolveLimitsFromPackage(target);
    const priceLabel = `${formatMoney(amountCents, target.currency)} / ${billingInterval}`;

    await Promise.all([
      audit({
        actorId: user.id,
        actorRole: "customer",
        action: "subscription.start_trial",
        entityType: "subscription",
        entityId: sub!.id,
        metadata: { packageId: target.id, billingInterval, amountCents },
      }),
      db.insert(notifications).values([
        {
          userId: user.id,
          audience: "customer",
          type: "subscription_started",
          title: `${target.name} trial started`,
          body: `Your ${TRIAL_DAYS}-day free trial is active until ${trialEndStr}. Invoice ${invoice!.invoiceNumber} is ready — pay via Payoneer using reference ${request.reference} to keep access after the trial.`,
          link: `/dashboard/invoices/${invoice!.id}`,
        },
        {
          audience: "admin",
          userId: null,
          type: "subscription_started",
          title: `New subscription: ${user.email}`,
          body: `${user.email} started a ${target.name} trial (${priceLabel}). Invoice ${invoice!.invoiceNumber}.`,
          link: "/admin/subscriptions",
        },
      ]),
    ]);

    return ok({
      subscriptionNumber: sub!.subscriptionNumber,
      packageId: target.id,
      planName: target.name,
      planSlug: target.slug,
      amountCents,
      currency: target.currency,
      interval: billingInterval,
      status: "trialing",
      startDate: startDateStr,
      trialEndsAt: trialEndStr,
      invoiceId: invoice!.id,
      paymentReference: request.reference,
      limits: resolved.limits,
      features: resolved.features,
    });
  } catch (err) {
    return handleError(err);
  }
}
