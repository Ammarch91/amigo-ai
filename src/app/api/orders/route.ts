import { z } from "zod";
import { db } from "@/lib/db";
import { eq } from "drizzle-orm";
import { user as users, customerProfiles } from "@/lib/schema";
import { fail, guardRateLimit, handleError, ok } from "@/lib/api";
import { createOrder } from "@/lib/orders";
import { getSession } from "@/lib/session";

const schema = z.object({
  customerName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  businessName: z.string().trim().max(160).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().or(z.literal("")),
  websiteUrl: z.string().trim().max(300).optional().or(z.literal("")),
  serviceId: z.number().int().positive().nullable().optional(),
  packageId: z.number().int().positive().nullable().optional(),
  paymentType: z.enum(["one_time", "recurring", "custom_quote"]),
  requirements: z.string().trim().min(10).max(8000),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
});

export async function POST(req: Request) {
  const limited = guardRateLimit(req, "orders", 10, 10 * 60_000);
  if (limited) return limited;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return fail("Please check the highlighted fields and try again.", 422, {
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      });
    }
    const data = parsed.data;

    const session = await getSession();
    let userId = session?.user?.id ?? null;
    let email = data.email;

    if (userId) {
      const existing = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (existing[0]) email = existing[0].email;
    } else {
      const existing = await db.select().from(users).where(eq(users.email, data.email)).limit(1);
      if (existing[0]) userId = existing[0].id;
    }

    const order = await createOrder({
      userId,
      customerName: data.customerName,
      guestEmail: email,
      businessName: data.businessName || null,
      country: data.country || null,
      websiteUrl: data.websiteUrl || null,
      serviceId: data.serviceId ?? null,
      packageId: data.packageId ?? null,
      paymentType: data.paymentType,
      requirements: data.requirements,
      notes: data.notes || "",
    });

    if (userId) {
      const profile = await db
        .select()
        .from(customerProfiles)
        .where(eq(customerProfiles.userId, userId))
        .limit(1);
      if (!profile[0]) {
        await db.insert(customerProfiles).values({
          userId,
          businessName: data.businessName || null,
          country: data.country || null,
          websiteUrl: data.websiteUrl || null,
        });
      }
    }

    return ok({ orderNumber: order.orderNumber, orderId: order.id });
  } catch (err) {
    return handleError(err);
  }
}
