import { and, eq } from "drizzle-orm";
import { db } from "./db";
import { orders, orderEvents, pricingPackages, services } from "./schema";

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
