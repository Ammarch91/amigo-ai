import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingPackages } from "@/lib/schema";
import { fail, guardRateLimit, handleError, ok, requireCustomerSession } from "@/lib/api";
import { getUserPlan, planPriceForInterval } from "@/lib/plans";
import { ensureStripeCustomer, syncStripeSubscription } from "@/lib/billing";
import { notify } from "@/lib/notifications";
import {
  ensurePlanProductId,
  getStripe,
  STRIPE_TRIAL_DAYS,
  stripeConfigured,
  stripeLiveKeyBlocked,
  stripeTestKeyBlocked,
} from "@/lib/stripe";

const schema = z.object({
  packageId: z.number().int().positive(),
  billingInterval: z.enum(["month", "year"]).default("month"),
  paymentMethodId: z.string().min(3),
});

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const user = auth.session.user;

  if (!stripeConfigured()) {
    return fail("Payments are not configured yet. Please try again later.", 503);
  }
  if (stripeLiveKeyBlocked()) {
    return fail("Live payments are disabled in staging. Use Stripe test keys.", 503);
  }
  if (stripeTestKeyBlocked()) {
    return fail("Test payments are disabled in production. Use a live Stripe key.", 503);
  }

  const limited = await guardRateLimit(req, `start-plan:${user.id}`, 10, 60_000);
  if (limited) return limited;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a plan and add a card to continue.", 422);
    const { packageId, billingInterval, paymentMethodId } = parsed.data;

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
    const plan = rows[0];
    if (!plan) return fail("That plan is no longer available.", 404);

    const current = await getUserPlan(user.id);
    if (current.hasAccess) {
      return fail("You already have an active plan. Manage it from your plan page.", 409, {
        planUrl: "/dashboard/plan",
      });
    }

    const amountCents = planPriceForInterval(plan, billingInterval);
    if (amountCents <= 0) return fail("This plan is not available for checkout.", 422);

    const stripe = getStripe();
    const customerId = await ensureStripeCustomer(user);

    await stripe.paymentMethods.attach(paymentMethodId, { customer: customerId });
    await stripe.customers.update(customerId, {
      invoice_settings: { default_payment_method: paymentMethodId },
    });

    const productId = await ensurePlanProductId(plan);

    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      default_payment_method: paymentMethodId,
      trial_period_days: STRIPE_TRIAL_DAYS,
      payment_behavior: "allow_incomplete",
      items: [
        {
          quantity: 1,
          price_data: {
            currency: plan.currency.toLowerCase(),
            product: productId,
            unit_amount: amountCents,
            recurring: { interval: billingInterval },
          },
        },
      ],
      metadata: {
        userId: user.id,
        packageId: String(plan.id),
        billingInterval,
      },
    });

    const synced = await syncStripeSubscription(subscription.id);

    await notify({
      audience: "customer",
      userId: user.id,
      type: "subscription_started",
      title: `Your ${plan.name} plan is active`,
      body: `You're on the ${plan.name} plan, billed ${billingInterval === "year" ? "yearly" : "monthly"}. Your ${STRIPE_TRIAL_DAYS}-day trial has started.`,
      link: "/dashboard/plan",
    });

    return ok({
      subscriptionId: subscription.id,
      status: synced?.status ?? subscription.status,
    });
  } catch (err) {
    return handleError(err);
  }
}
