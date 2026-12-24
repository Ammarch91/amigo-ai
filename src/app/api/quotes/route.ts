import { z } from "zod";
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
  requirements: z.string().trim().min(10).max(8000),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
});

export async function POST(req: Request) {
  const limited = guardRateLimit(req, "quotes", 8, 10 * 60_000);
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

    const order = await createOrder({
      userId: session?.user?.id ?? null,
      customerName: data.customerName,
      guestEmail: data.email,
      businessName: data.businessName || null,
      country: data.country || null,
      websiteUrl: data.websiteUrl || null,
      serviceId: data.serviceId ?? null,
      packageId: null,
      paymentType: "custom_quote",
      requirements: data.requirements,
      notes: data.notes || "",
    });

    return ok({ orderNumber: order.orderNumber });
  } catch (err) {
    return handleError(err);
  }
}
