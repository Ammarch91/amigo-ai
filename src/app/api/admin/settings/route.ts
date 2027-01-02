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
              address: z.string().trim().max(400).optional(),
              defaultCurrency: z.string().length(3).optional(),
              taxEnabled: z.boolean().optional(),
              taxRateBps: z.number().int().min(0).max(10000).optional(),
              invoicePrefix: z.string().trim().max(12).optional(),
              invoiceTerms: z.string().trim().max(1000).optional(),
              orderPrefix: z.string().trim().max(12).optional(),
            })
            .optional(),
          email: z
            .object({
              enabled: z.boolean().optional(),
              provider: z.string().trim().max(40).optional(),
              fromAddress: z.string().trim().max(200).optional(),
            })
            .optional(),
          maintenance: z
            .object({
              enabled: z.boolean().optional(),
              title: z.string().trim().max(120).optional(),
              message: z.string().trim().max(1200).optional(),
              expectedReturn: z.string().trim().max(160).optional(),
            })
            .optional(),
        })
        .safeParse(body.settings);
      if (!parsed.success) {
        return fail("Some settings are invalid. Check currency codes, tax rate and prefixes.", 422);
      }

      const before = parsed.data.maintenance ? await getSettings() : null;
      await saveSettings(parsed.data);
      await logAdminAction(auth.session.user.id, "settings.update", "settings", "business");
      if (
        parsed.data.maintenance &&
        before &&
        typeof parsed.data.maintenance.enabled === "boolean" &&
        parsed.data.maintenance.enabled !== before.maintenance.enabled
      ) {
        await logAdminAction(
          auth.session.user.id,
          parsed.data.maintenance.enabled ? "settings.maintenance.enable" : "settings.maintenance.disable",
          "settings",
          "maintenance",
          { enabled: parsed.data.maintenance.enabled },
        );
      }
      return ok({ saved: true });
    }

    return fail("Unknown action.", 400);
  } catch (err) {
    return handleError(err);
  }
}
