import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { customerProfiles, user as users } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";

export async function PATCH(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const body = await req.json();
    const userId = z.string().min(1).parse(body.userId);
    const parsed = z
      .object({
        businessName: z.string().trim().max(160).optional(),
        country: z.string().trim().max(80).optional(),
        websiteUrl: z.string().trim().max(300).optional(),
        phone: z.string().trim().max(60).optional(),
        internalNotes: z.string().max(5000).optional(),
        accountManagerName: z.string().trim().max(160).optional(),
        accountManagerEmail: z.string().trim().max(200).optional(),
        accountManagerPhone: z.string().trim().max(60).optional(),
        accountManagerNote: z.string().trim().max(1000).optional(),
        accountStatus: z.enum(["active", "suspended", "closed"]).optional(),
      })
      .safeParse(body);
    if (!parsed.success) return fail("Invalid customer update.", 422);

    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return fail("Customer not found.", 404);

    const existing = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.userId, userId))
      .limit(1);

    const values = {
      ...parsed.data,
      updatedAt: new Date(),
    };

    if (existing[0]) {
      await db.update(customerProfiles).set(values).where(eq(customerProfiles.userId, userId));
    } else {
      await db.insert(customerProfiles).values({ userId, ...values });
    }

    if (parsed.data.accountStatus === "suspended" || parsed.data.accountStatus === "closed") {
      await db.update(users).set({ banned: true }).where(eq(users.id, userId));
    } else if (parsed.data.accountStatus === "active") {
      await db.update(users).set({ banned: false }).where(eq(users.id, userId));
    }

    await logAdminAction(auth.session.user.id, "customer.update", "customer", userId, {
      accountStatus: parsed.data.accountStatus,
    });
    return ok({ updated: true });
  } catch (err) {
    return handleError(err);
  }
}
