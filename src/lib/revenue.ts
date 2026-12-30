import { db } from "./db";
import { and, eq, gte, lte, sql, desc, asc } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  invoices,
  invoiceItems,
  orders,
  payments,
  pricingPackages,
  services,
  subscriptions,
  user as users,
} from "./schema";

export async function getOrderByNumber(orderNumber: string) {
  const rows = await db
    .select({
      order: orders,
      service: services,
      package: pricingPackages,
    })
    .from(orders)
    .leftJoin(services, eq(orders.serviceId, services.id))
    .leftJoin(pricingPackages, eq(orders.packageId, pricingPackages.id))
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);
  return rows[0] ?? null;
}

export async function getInvoiceWithItems(invoiceId: number) {
  const inv = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
  if (!inv[0]) return null;
  const items = await db
    .select()
    .from(invoiceItems)
    .where(eq(invoiceItems.invoiceId, invoiceId))
    .orderBy(asc(invoiceItems.id));
  return { invoice: inv[0], items };
}

export type RevenuePoint = { label: string; amountCents: number };

export async function revenueByPeriod(
  from: Date,
  to: Date,
  granularity: "day" | "month" | "year",
): Promise<RevenuePoint[]> {
  const dateExpr =
    granularity === "day"
      ? sql`to_char(${payments.paidAt}, 'YYYY-MM-DD')`
      : granularity === "year"
        ? sql`to_char(${payments.paidAt}, 'YYYY')`
        : sql`to_char(${payments.paidAt}, 'YYYY-MM')`;

  const rows = await db
    .select({
      label: sql<string>`${dateExpr}`.as("label"),
      amountCents: sql<string>`coalesce(sum(${payments.amountCents}), 0)`.as("amountCents"),
    })
    .from(payments)
    .where(
      and(
        eq(payments.status, "paid"),
        gte(payments.paidAt, from),
        lte(payments.paidAt, to),
      ),
    )
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  return rows.map((r) => ({ label: r.label, amountCents: Number(r.amountCents) }));
}

export async function revenueByService(from?: Date, to?: Date) {
  const conditions = [eq(payments.status, "paid")];
  if (from) conditions.push(gte(payments.paidAt, from));
  if (to) conditions.push(lte(payments.paidAt, to));

  return db
    .select({
      service: services.title,
      amountCents: sql<string>`coalesce(sum(${payments.amountCents}), 0)`.as("amountCents"),
    })
    .from(payments)
    .leftJoin(orders, eq(payments.orderId, orders.id))
    .leftJoin(services, eq(orders.serviceId, services.id))
    .where(and(...conditions))
    .groupBy(services.title)
    .orderBy(sql`sum(${payments.amountCents}) desc`);
}

export async function revenueByPaymentType(from?: Date, to?: Date) {
  const conditions = [eq(payments.status, "paid")];
  if (from) conditions.push(gte(payments.paidAt, from));
  if (to) conditions.push(lte(payments.paidAt, to));

  return db
    .select({
      paymentType: payments.paymentType,
      amountCents: sql<string>`coalesce(sum(${payments.amountCents}), 0)`.as("amountCents"),
    })
    .from(payments)
    .where(and(...conditions))
    .groupBy(payments.paymentType);
}

export async function revenueByCustomer(from?: Date, to?: Date) {
  const conditions = [eq(payments.status, "paid")];
  if (from) conditions.push(gte(payments.paidAt, from));
  if (to) conditions.push(lte(payments.paidAt, to));

  return db
    .select({
      customerId: payments.userId,
      name: users.name,
      email: users.email,
      amountCents: sql<string>`coalesce(sum(${payments.amountCents}), 0)`.as("amountCents"),
    })
    .from(payments)
    .leftJoin(users, eq(payments.userId, users.id))
    .where(and(...conditions))
    .groupBy(payments.userId, users.name, users.email)
    .orderBy(sql`sum(${payments.amountCents}) desc`)
    .limit(50);
}

export async function revenueByPlan(from?: Date, to?: Date) {
  const subscriptionPackages = alias(pricingPackages, "subscription_packages");
  const planName = sql<string | null>`coalesce(${pricingPackages.name}, ${subscriptionPackages.name})`;
  const conditions = [eq(payments.status, "paid")];
  if (from) conditions.push(gte(payments.paidAt, from));
  if (to) conditions.push(lte(payments.paidAt, to));

  return db
    .select({
      package: planName.as("package"),
      amountCents: sql<string>`coalesce(sum(${payments.amountCents}), 0)`.as("amountCents"),
    })
    .from(payments)
    .leftJoin(orders, eq(payments.orderId, orders.id))
    .leftJoin(pricingPackages, eq(orders.packageId, pricingPackages.id))
    .leftJoin(subscriptions, eq(payments.subscriptionId, subscriptions.id))
    .leftJoin(subscriptionPackages, eq(subscriptions.packageId, subscriptionPackages.id))
    .where(and(...conditions))
    .groupBy(planName)
    .orderBy(sql`sum(${payments.amountCents}) desc`);
}

export async function recentPayments(limit = 10) {
  return db
    .select()
    .from(payments)
    .orderBy(desc(payments.createdAt))
    .limit(limit);
}
