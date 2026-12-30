import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "./db";
import { customerProfiles, invoiceItems, invoices, notifications, payments, subscriptions } from "./schema";
import { getStripe } from "./stripe";
import { subscriptionNumber } from "./ids";

export type BillingInterval = "month" | "year";

export function normalizeInterval(value: string | null | undefined): BillingInterval {
  return value === "year" ? "year" : "month";
}

function toDateString(unixSeconds: number | null | undefined) {
  if (!unixSeconds) return null;
  return new Date(unixSeconds * 1000).toISOString().slice(0, 10);
}

function getCustomerId(customer: string | Stripe.Customer | Stripe.DeletedCustomer): string {
  return typeof customer === "string" ? customer : customer.id;
}

function getSubscriptionFromInvoice(invoice: Stripe.Invoice): string | null {
  const subscription = invoice.parent?.subscription_details?.subscription;
  if (!subscription) return null;
  return typeof subscription === "string" ? subscription : subscription.id;
}

function mapStatus(subscription: Stripe.Subscription) {
  if (subscription.cancel_at_period_end) {
    if (subscription.status === "active" || subscription.status === "trialing") {
      return "cancelled";
    }
  }
  switch (subscription.status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
    case "unpaid":
    case "paused":
      return "past_due";
    case "canceled":
      return "cancelled";
    case "incomplete":
    case "incomplete_expired":
      return "expired";
    default:
      return "past_due";
  }
}

export async function ensureStripeCustomer(user: {
  id: string;
  email: string;
  name?: string | null;
}) {
  const rows = await db
    .select()
    .from(customerProfiles)
    .where(eq(customerProfiles.userId, user.id))
    .limit(1);
  const existing = rows[0];
  if (existing?.stripeCustomerId) return existing.stripeCustomerId;

  const stripe = getStripe();
  const customer = await stripe.customers.create({
    email: user.email,
    name: user.name ?? undefined,
    metadata: { userId: user.id },
  });

  await db
    .insert(customerProfiles)
    .values({ userId: user.id, stripeCustomerId: customer.id })
    .onConflictDoUpdate({
      target: customerProfiles.userId,
      set: { stripeCustomerId: customer.id, updatedAt: new Date() },
    });

  return customer.id;
}

export type SyncedSubscription = {
  id: number;
  userId: string;
  packageId: number | null;
  status: string;
  accessEndsAt: string | null;
};

export async function applyStripeSubscription(
  subscription: Stripe.Subscription,
): Promise<SyncedSubscription | null> {
  const customerId = getCustomerId(subscription.customer);
  const metadataUserId = subscription.metadata?.userId;

  let userId = metadataUserId || null;
  if (!userId) {
    const profileRows = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.stripeCustomerId, customerId))
      .limit(1);
    userId = profileRows[0]?.userId ?? null;
  }

  const existingRows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.stripeSubscriptionId, subscription.id))
    .limit(1);
  const existing = existingRows[0] ?? null;

  if (!userId) {
    console.warn("[stripe] Could not resolve user for subscription", subscription.id);
    return null;
  }

  const metadataPackageId = subscription.metadata?.packageId
    ? Number(subscription.metadata.packageId)
    : null;
  const packageId = Number.isFinite(metadataPackageId)
    ? metadataPackageId
    : (existing?.packageId ?? null);

  if (!packageId) {
    console.warn(
      "[stripe] Subscription missing package metadata; refusing to grant plan access",
      subscription.id,
    );
  }

  const item = subscription.items.data[0];
  const price = item?.price ?? null;
  const interval = normalizeInterval(
    price?.recurring?.interval ?? subscription.metadata?.billingInterval ?? existing?.billingInterval,
  );
  const amountCents = price?.unit_amount ?? existing?.amountCents ?? 0;
  const currency = (price?.currency ?? existing?.currency ?? "usd").toUpperCase();
  const periodEnd = item?.current_period_end ?? subscription.trial_end ?? null;
  const status = mapStatus(subscription);
  const paymentMethod =
    typeof subscription.default_payment_method === "object" &&
    subscription.default_payment_method !== null
      ? subscription.default_payment_method
      : null;
  const brand = paymentMethod?.card?.brand ?? existing?.paymentMethodBrand ?? null;
  const last4 = paymentMethod?.card?.last4 ?? existing?.paymentMethodLast4 ?? null;
  const nextBillingDate = toDateString(periodEnd);
  const accessEndsAt = status === "active" ? null : nextBillingDate;
  const startDate =
    toDateString(subscription.start_date) ?? toDateString(subscription.created) ?? null;
  const now = new Date();

  await db
    .insert(customerProfiles)
    .values({ userId, stripeCustomerId: customerId })
    .onConflictDoUpdate({
      target: customerProfiles.userId,
      set: { stripeCustomerId: customerId, updatedAt: now },
    });

  const values = {
    userId,
    packageId,
    serviceId: null,
    amountCents,
    currency,
    billingInterval: interval,
    collectionMode: "stripe",
    status,
    startDate: startDate ?? now.toISOString().slice(0, 10),
    nextBillingDate,
    cancelledAt: status === "cancelled" ? now : null,
    accessEndsAt,
    stripeCustomerId: customerId,
    stripeSubscriptionId: subscription.id,
    stripePriceId: price?.id ?? existing?.stripePriceId ?? null,
    paymentMethodBrand: brand,
    paymentMethodLast4: last4,
    updatedAt: now,
  };

  if (existing) {
    await db.update(subscriptions).set(values).where(eq(subscriptions.id, existing.id));
    return {
      id: existing.id,
      userId,
      packageId,
      status,
      accessEndsAt,
    };
  }

  const [created] = await db
    .insert(subscriptions)
    .values({
      ...values,
      subscriptionNumber: subscriptionNumber(),
    })
    .returning();

  return {
    id: created!.id,
    userId,
    packageId,
    status,
    accessEndsAt,
  };
}

export async function syncStripeSubscription(stripeSubscriptionId: string) {
  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId, {
    expand: ["default_payment_method"],
  });
  return applyStripeSubscription(subscription);
}

function dateOnly(unixSeconds: number | null | undefined) {
  if (!unixSeconds) return new Date().toISOString().slice(0, 10);
  return new Date(unixSeconds * 1000).toISOString().slice(0, 10);
}

async function upsertStripeInvoice(
  invoice: Stripe.Invoice,
  local: { id: number; userId: string; packageId: number | null },
  status: "paid" | "unpaid",
): Promise<number | null> {
  const number = invoice.number ?? `STRIPE-${invoice.id}`;
  const amount = invoice.amount_paid || invoice.amount_due || invoice.total || 0;
  const paidAt = invoice.status_transitions?.paid_at
    ? new Date(invoice.status_transitions.paid_at * 1000)
    : null;
  const issueDate = dateOnly(invoice.created ?? invoice.status_transitions?.finalized_at);

  const existing = await db
    .select()
    .from(invoices)
    .where(eq(invoices.invoiceNumber, number))
    .limit(1);

  if (existing[0]) {
    await db
      .update(invoices)
      .set({
        status,
        totalCents: amount || existing[0].totalCents,
        subtotalCents: amount || existing[0].subtotalCents,
        paidAt: status === "paid" ? (paidAt ?? new Date()) : null,
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, existing[0].id));
    return existing[0].id;
  }

  // A $0 invoice means there was nothing to charge — e.g. the $0 invoice Stripe
  // generates when a free trial starts. Don't create a customer-facing invoice.
  if (amount <= 0) return null;

  const [created] = await db
    .insert(invoices)
    .values({
      invoiceNumber: number,
      userId: local.userId,
      subscriptionId: local.id,
      status,
      currency: (invoice.currency ?? "usd").toUpperCase(),
      billingName: invoice.customer_name ?? "",
      billingEmail: invoice.customer_email ?? "",
      issueDate,
      dueDate: issueDate,
      subtotalCents: amount,
      totalCents: amount,
      notes: "Stripe subscription invoice.",
      paidAt: status === "paid" ? (paidAt ?? new Date()) : null,
    })
    .onConflictDoNothing({ target: invoices.invoiceNumber })
    .returning();

  if (created) {
    await db.insert(invoiceItems).values({
      invoiceId: created.id,
      description: `Subscription payment — ${number}`,
      quantity: 1,
      unitPriceCents: amount,
      amountCents: amount,
      packageId: local.packageId,
    });
    return created.id;
  }

  const fallback = await db
    .select()
    .from(invoices)
    .where(eq(invoices.invoiceNumber, number))
    .limit(1);
  return fallback[0]?.id ?? null;
}

export async function recordInvoicePayment(invoice: Stripe.Invoice) {
  const stripeSubscriptionId = getSubscriptionFromInvoice(invoice);
  if (!stripeSubscriptionId) return;

  await syncStripeSubscription(stripeSubscriptionId);

  const localRows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.stripeSubscriptionId, stripeSubscriptionId))
    .limit(1);
  const local = localRows[0];
  if (!local) return;

  const invoiceRowId = await upsertStripeInvoice(invoice, local, "paid");
  if (!invoice.amount_paid || invoice.amount_paid <= 0) return;

  const transactionId = invoice.id;

  await db
    .insert(payments)
    .values({
      transactionId,
      subscriptionId: local.id,
      invoiceId: invoiceRowId,
      userId: local.userId,
      amountCents: invoice.amount_paid,
      currency: (invoice.currency ?? "usd").toUpperCase(),
      provider: "stripe",
      paymentType: "recurring",
      paymentReference: invoice.number ?? invoice.id,
      method: "card",
      status: "paid",
      verificationSource: "stripe_webhook",
      verifiedAt: new Date(),
      paidAt: invoice.status_transitions?.paid_at
        ? new Date(invoice.status_transitions.paid_at * 1000)
        : new Date(),
      notes: "Stripe subscription invoice payment.",
    })
    .onConflictDoNothing({ target: payments.transactionId });
}

export async function markInvoiceFailed(invoice: Stripe.Invoice) {
  const stripeSubscriptionId = getSubscriptionFromInvoice(invoice);
  if (!stripeSubscriptionId) return;

  const synced = await syncStripeSubscription(stripeSubscriptionId);
  if (!synced) return;

  const localRows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.stripeSubscriptionId, stripeSubscriptionId))
    .limit(1);
  const local = localRows[0];
  if (local) {
    await upsertStripeInvoice(invoice, local, "unpaid");
  }

  await db.insert(notifications).values({
    userId: synced.userId,
    audience: "customer",
    type: "payment_failed",
    title: "We couldn't charge your card",
    body: "Your latest subscription payment failed. Please update your payment method to keep access — Stripe will retry automatically once it's updated.",
    link: "/dashboard/payment-method",
  });
}
