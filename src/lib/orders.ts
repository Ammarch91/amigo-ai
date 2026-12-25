import { and, eq } from "drizzle-orm";
import { db } from "./db";
import {
  orders,
  orderEvents,
  pricingPackages,
  services,
  notifications,
} from "./schema";
import { orderNumber as makeOrderNumber } from "./ids";
import { getSettings } from "./settings";
import { notifyAdmins } from "./notifications";
import { sendEmail } from "./email";
import { appUrl } from "./app-url";

export type CreateOrderInput = {
  userId?: string | null;
  customerName: string;
  guestEmail: string;
  businessName?: string | null;
  country?: string | null;
  websiteUrl?: string | null;
  serviceId: number | null;
  packageId: number | null;
  paymentType: "one_time" | "recurring" | "custom_quote";
  billingCycle?: "monthly" | "yearly";
  requirements: string;
  notes?: string | null;
};

export async function createOrder(input: CreateOrderInput) {
  const settings = await getSettings();

  let service = null;
  if (input.serviceId) {
    const rows = await db.select().from(services).where(eq(services.id, input.serviceId)).limit(1);
    service = rows[0] ?? null;
  }

  let pkg = null;
  if (input.packageId) {
    const rows = await db
      .select()
      .from(pricingPackages)
      .where(eq(pricingPackages.id, input.packageId))
      .limit(1);
    pkg = rows[0] ?? null;
  }

  const paymentType = input.paymentType;
  const cycle = input.billingCycle === "yearly" ? "yearly" : "monthly";

  const monthlyCents = pkg
    ? pkg.monthlyPriceCents > 0
      ? pkg.monthlyPriceCents
      : pkg.priceCents
    : 0;
  const yearlyCents = pkg
    ? pkg.yearlyPriceCents > 0
      ? pkg.yearlyPriceCents
      : monthlyCents * 12
    : 0;
  const periodCents = paymentType === "recurring" ? (cycle === "yearly" ? yearlyCents : monthlyCents) : 0;

  // First payment covers any setup fee plus the first billing period. For
  // one-time orders it is simply the package price. The interval is always
  // tracked so recurring invoices can roll over correctly.
  const chargedNowCents =
    paymentType === "recurring"
      ? (pkg?.setupPriceCents ?? 0) + periodCents
      : paymentType === "one_time"
        ? (pkg?.priceCents ?? 0) + (pkg?.setupPriceCents ?? 0)
        : 0;
  const recurringAmountCents = periodCents;

  const number = makeOrderNumber(settings.orderPrefix || "BF");

  const inserted = await db
    .insert(orders)
    .values({
      orderNumber: number,
      userId: input.userId ?? null,
      guestEmail: input.guestEmail.toLowerCase(),
      customerName: input.customerName,
      businessName: input.businessName ?? null,
      country: input.country ?? null,
      websiteUrl: input.websiteUrl ?? null,
      serviceId: input.serviceId,
      packageId: input.packageId,
      paymentType,
      setupAmountCents: chargedNowCents,
      recurringAmountCents,
      billingInterval: paymentType === "recurring" ? (cycle === "yearly" ? "year" : "month") : null,
      currency: pkg?.currency ?? settings.defaultCurrency,
      requirements: input.requirements,
      notes: input.notes ?? "",
      status: "awaiting_payment",
    })
    .returning();

  const order = inserted[0]!;

  await db.insert(orderEvents).values({
    orderId: order.id,
    actorRole: "customer",
    type: "order_created",
    toStatus: "awaiting_payment",
    message: "Order submitted. Awaiting scope confirmation and payment.",
  });

  await notifyAdmins({
    type: "order_created",
    title: `New order ${order.orderNumber}`,
    body: `${order.customerName} requested ${service?.title ?? "a service"}.`,
    link: `/admin/orders/${order.id}`,
  });

  if (input.userId) {
    await db.insert(notifications).values({
      userId: input.userId,
      audience: "customer",
      type: "order_created",
      title: `Order ${order.orderNumber} received`,
      body: "We received your order. It is pending payment — check your dashboard for the next steps.",
      link: `/dashboard/orders/${order.orderNumber}`,
    });
  }

  const dashboardLink = appUrl(`/dashboard/orders/${order.orderNumber}`);
  await sendEmail({
    to: order.guestEmail,
    subject: `We received your BotFlow AI order ${order.orderNumber}`,
    body: [
      `Hi ${order.customerName},`,
      "",
      `Thanks for your order (${order.orderNumber}). It is currently pending payment.`,
      "Our team will confirm the scope and final amount, then post the payment details and instructions in your dashboard.",
      "",
      `Check your dashboard for updates: ${dashboardLink}`,
      "",
      "You will be able to upload your payment receipt or screenshot there once the payment request is ready.",
    ].join("\n"),
  });

  return order;
}

export async function appendOrderEvent(input: {
  orderId: number;
  actorId?: string | null;
  actorRole: "customer" | "admin" | "system";
  type: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  message?: string;
}) {
  await db.insert(orderEvents).values({
    orderId: input.orderId,
    actorId: input.actorId ?? null,
    actorRole: input.actorRole,
    type: input.type,
    fromStatus: input.fromStatus ?? null,
    toStatus: input.toStatus ?? null,
    message: input.message ?? "",
  });
}

export async function getOrderForUser(orderNumber: string, userId: string) {
  const rows = await db
    .select({
      order: orders,
      serviceTitle: services.title,
      packageName: pricingPackages.name,
    })
    .from(orders)
    .leftJoin(services, eq(orders.serviceId, services.id))
    .leftJoin(pricingPackages, eq(orders.packageId, pricingPackages.id))
    .where(and(eq(orders.orderNumber, orderNumber), eq(orders.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}
