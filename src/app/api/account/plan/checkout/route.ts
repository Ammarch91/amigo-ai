import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingPackages } from "@/lib/schema";
import { fail, guardRateLimit, handleError, ok, requireCustomerSession } from "@/lib/api";
import { getUserPlan, planPriceForInterval } from "@/lib/plans";
import { ensureStripeCustomer } from "@/lib/billing";
import { getStripe, requestOrigin, STRIPE_TRIAL_DAYS, stripeConfigured } from "@/lib/stripe";

const schema = z.object({
  packageId: z.number().int().positive(),
  billingInterval: z.enum(["month", "year"]).default("month"),
});

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const user = auth.session.user;

  if (!stripeConfigured()) {
    return fail("Payments are not configured yet. Please try again later.", 503);
  }

  const limited = guardRateLimit(req, `checkout:${user.id}`, 10, 60_000);
  if (limited) return limited;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a plan to continue.", 422);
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
    const origin = requestOrigin(req);

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: plan.currency.toLowerCase(),
            unit_amount: amountCents,
            recurring: { interval: billingInterval },
            product_data: {
              name: `${plan.name} plan`,
              description: plan.tagline || undefined,
            },
          },
        },
      ],
      subscription_data: {
        trial_period_days: STRIPE_TRIAL_DAYS,
        metadata: {
          userId: user.id,
          packageId: String(plan.id),
          billingInterval,
        },
      },
      metadata: {
        userId: user.id,
        packageId: String(plan.id),
        billingInterval,
      },
      client_reference_id: user.id,
      customer_update: { address: "auto", name: "auto" },
      billing_address_collection: "auto",
      allow_promotion_codes: true,
      success_url: `${origin}/subscribe/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/subscribe/payment?plan=${encodeURIComponent(plan.slug)}&billing=${billingInterval}&canceled=1`,
    });

    if (!session.url) return fail("Could not start checkout. Please try again.", 502);

    return ok({ url: session.url, sessionId: session.id });
  } catch (err) {
    return handleError(err);
  }
}
