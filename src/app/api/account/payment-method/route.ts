import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { ensureStripeCustomer, syncStripeSubscription } from "@/lib/billing";
import { getStripe, stripeConfigured, stripeLiveKeyBlocked, stripeTestKeyBlocked } from "@/lib/stripe";

const schema = z.object({ paymentMethodId: z.string().min(3) });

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

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Add a valid card to continue.", 422);
    const { paymentMethodId } = parsed.data;

    const stripe = getStripe();
    const customerId = await ensureStripeCustomer(user);

    await stripe.paymentMethods.attach(paymentMethodId, { customer: customerId });
    await stripe.customers.update(customerId, {
      invoice_settings: { default_payment_method: paymentMethodId },
    });

    const subRows = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, user.id))
      .orderBy(subscriptions.createdAt)
      .limit(20);
    const activeSub = [...subRows].reverse().find((s) => s.stripeSubscriptionId);

    if (activeSub?.stripeSubscriptionId) {
      await stripe.subscriptions.update(activeSub.stripeSubscriptionId, {
        default_payment_method: paymentMethodId,
      });
      await syncStripeSubscription(activeSub.stripeSubscriptionId);
    }

    const pm = await stripe.paymentMethods.retrieve(paymentMethodId);
    return ok({
      brand: pm.card?.brand ?? null,
      last4: pm.card?.last4 ?? null,
    });
  } catch (err) {
    return handleError(err);
  }
}
