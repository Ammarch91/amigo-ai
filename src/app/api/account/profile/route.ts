import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { customerProfiles } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";

export async function GET() {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const rows = await db
    .select()
    .from(customerProfiles)
    .where(eq(customerProfiles.userId, auth.session.user.id))
    .limit(1);
  return ok(rows[0] ?? null);
}

const schema = z.object({
  businessName: z.string().trim().max(160).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().or(z.literal("")),
  websiteUrl: z.string().trim().max(300).optional().or(z.literal("")),
  phone: z.string().trim().max(60).optional().or(z.literal("")),
});

export async function PATCH(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Please check the form and try again.", 422);

    const data = parsed.data;
    const values = {
      businessName: data.businessName || null,
      country: data.country || null,
      websiteUrl: data.websiteUrl || null,
      phone: data.phone || null,
      updatedAt: new Date(),
    };

    const existing = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.userId, auth.session.user.id))
      .limit(1);

    if (existing[0]) {
      await db
        .update(customerProfiles)
        .set(values)
        .where(eq(customerProfiles.userId, auth.session.user.id));
    } else {
      await db.insert(customerProfiles).values({
        userId: auth.session.user.id,
        ...values,
      });
    }

    return ok({ saved: true });
  } catch (err) {
    return handleError(err);
  }
}
