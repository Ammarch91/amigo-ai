import { z } from "zod";
import { db } from "@/lib/db";
import { notifications } from "@/lib/schema";
import { isNull, eq, and } from "drizzle-orm";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";
import { getSettings, saveSettings } from "@/lib/settings";

export async function PATCH(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const body = await req.json();

    if (body.action === "mark_all_read") {
      await db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(and(eq(notifications.audience, "admin"), isNull(notifications.readAt)));
      return ok({ marked: true });
    }

    if (body.action === "mark_read") {
      const id = z.number().int().positive().parse(body.id);
      await db.update(notifications).set({ readAt: new Date() }).where(eq(notifications.id, id));
      return ok({ marked: true });
    }

    if (body.action === "delete_all") {
      await db.delete(notifications).where(eq(notifications.audience, "admin"));
      await logAdminAction(auth.session.user.id, "notifications.delete_all", "notifications", "admin");
      return ok({ deleted: true });
    }

    if (body.action === "delete") {
      const id = z.number().int().positive().parse(body.id);
      await db
        .delete(notifications)
        .where(and(eq(notifications.id, id), eq(notifications.audience, "admin")));
      await logAdminAction(auth.session.user.id, "notifications.delete", "notification", id);
      return ok({ deleted: true });
    }

    if (body.action === "save_settings") {
      const parsed = z
        .object({
          business: z
            .object({
              businessName: z.string().trim().max(160).optional(),
              legalName: z.string().trim().max(160).optional(),
              email: z.string().trim().max(200).optional(),
              phone: z.string().trim().max(60).optional(),
              website: z.string().trim().max(300).optional(),
              logoUrl: z.string().trim().max(500).optional(),
              address: z.string().trim().max(400).optional(),
              country: z.string().trim().max(80).optional(),
              supportedCurrencies: z.array(z.string().length(3)).max(10).optional(),
              defaultCurrency: z.string().length(3).optional(),
              taxEnabled: z.boolean().optional(),
              taxRateBps: z.number().int().min(0).max(10000).optional(),
              invoicePrefix: z.string().trim().max(12).optional(),
              invoiceTerms: z.string().trim().max(1000).optional(),
              orderPrefix: z.string().trim().max(12).optional(),
            })
            .optional(),
          payoneer: z
            .object({
              enabled: z.boolean().optional(),
              accountName: z.string().trim().max(160).optional(),
              accountEmail: z.string().trim().max(200).optional(),
              paymentLink: z.string().trim().max(500).optional(),
              paymentInstructions: z.string().trim().max(4000).optional(),
              referencePrefix: z.string().trim().max(12).optional(),
              mode: z.enum(["manual_request", "payment_link"]).optional(),
            })
            .optional(),
          email: z
            .object({
              enabled: z.boolean().optional(),
              provider: z.string().trim().max(40).optional(),
              fromAddress: z.string().trim().max(200).optional(),
            })
            .optional(),
        })
        .parse(body.settings);

      await saveSettings(parsed);
      await logAdminAction(auth.session.user.id, "settings.update", "settings", "business");
      return ok({ saved: true });
    }

    return fail("Unknown action.", 400);
  } catch (err) {
    return handleError(err);
  }
}
