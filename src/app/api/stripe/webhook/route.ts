import type Stripe from "stripe";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/schema";
import { ok } from "@/lib/api";
import {
  applyStripeSubscription,
  markInvoiceFailed,
  recordInvoicePayment,
  syncStripeSubscription,
} from "@/lib/billing";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";

async function alreadyProcessed(eventId: string) {
  const rows = await db
    .select()
    .from(webhookEvents)
    .where(and(eq(webhookEvents.provider, "stripe"), eq(webhookEvents.eventId, eventId)))
    .limit(1);
  return Boolean(rows[0]?.processedAt);
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[stripe] STRIPE_WEBHOOK_SECRET is not set");
    return new Response("Webhook not configured", { status: 503 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Missing signature", { status: 400 });
  }

  const payload = await req.text();
  const stripe = getStripe();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch (err) {
    console.error("[stripe] Invalid webhook signature", err);
    return new Response("Invalid signature", { status: 400 });
  }

  if (await alreadyProcessed(event.id)) {
    return ok({ received: true, duplicate: true });
  }

  await db
    .insert(webhookEvents)
    .values({
      provider: "stripe",
      eventId: event.id,
      type: event.type,
      payload: event as unknown as Record<string, unknown>,
    })
    .onConflictDoNothing();

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.subscription) {
          const subscriptionId =
            typeof session.subscription === "string"
              ? session.subscription
              : session.subscription.id;
          await syncStripeSubscription(subscriptionId);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        await syncStripeSubscription(subscription.id);
        break;
      }
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        await applyStripeSubscription(subscription);
        break;
      }
      case "invoice.paid":
      case "invoice.payment_succeeded": {
        await recordInvoicePayment(event.data.object as Stripe.Invoice);
        break;
      }
      case "invoice.payment_failed": {
        await markInvoiceFailed(event.data.object as Stripe.Invoice);
        break;
      }
      default:
        break;
    }

    await db
      .update(webhookEvents)
      .set({ processedAt: new Date() })
      .where(and(eq(webhookEvents.provider, "stripe"), eq(webhookEvents.eventId, event.id)));

    return ok({ received: true });
  } catch (err) {
    console.error("[stripe] Webhook handler failed", event.type, err);
    return new Response("Webhook handler error", { status: 500 });
  }
}
