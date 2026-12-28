import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ orderNumber: string }> },
) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;

  try {
    const { orderNumber } = await params;
    const rows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.orderNumber, orderNumber), isNull(orders.userId)))
      .limit(1);
    const order = rows[0];
    if (!order || order.guestEmail.toLowerCase() !== auth.session.user.email.toLowerCase()) {
      return fail("Order not found.", 404);
    }

    await db
      .update(orders)
      .set({ userId: auth.session.user.id, updatedAt: new Date() })
      .where(eq(orders.id, order.id));

    return ok({ claimed: true });
  } catch (err) {
    return handleError(err);
  }
}
