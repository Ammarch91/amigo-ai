import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projectGoogleSettings } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import {
  getConnection,
  getOwnedProject,
  getProjectSettings,
  isValidTimeZone,
  serializeGoogleSettings,
} from "@/lib/google";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

async function projectIdFrom(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(id);
  return parsed.success ? parsed.data : null;
}

const schema = z.object({
  bookingEnabled: z.boolean().optional(),
  notifyEnabled: z.boolean().optional(),
  notifyEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .refine(
      (value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      "Enter a valid notification email.",
    )
    .optional(),
  sheetId: z.string().trim().max(200).optional(),
  timezone: z.string().trim().max(80).optional(),
  durationMinutes: z.number().int().min(15).max(180).optional(),
  windowDays: z.number().int().min(1).max(60).optional(),
  workdayStartHour: z.number().int().min(0).max(23).optional(),
  workdayEndHour: z.number().int().min(1).max(24).optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check the Google settings.", 422);
    }
    const input = parsed.data;

    const plan = await getUserPlan(auth.session.user.id);
    if (input.bookingEnabled === true && !hasPlanFeature(plan, "calendarBooking")) {
      return fail(
        plan.hasAccess
          ? "Calendar booking isn't included in your current plan. Upgrade to enable it."
          : "Choose a plan to enable calendar booking.",
        402,
      );
    }
    if (
      (input.notifyEnabled === true || (input.sheetId !== undefined && input.sheetId.trim() !== "")) &&
      !hasPlanFeature(plan, "gmailSheets")
    ) {
      return fail(
        plan.hasAccess
          ? "Gmail and Google Sheets integrations require the Growth plan or higher."
          : "Choose a plan to enable lead notifications.",
        402,
      );
    }

    const current = await getProjectSettings(projectId);
    const nextStart = input.workdayStartHour ?? current.workdayStartHour;
    const nextEnd = input.workdayEndHour ?? current.workdayEndHour;
    if (nextStart >= nextEnd) {
      return fail("The working day must end after it starts.", 422);
    }
    if (input.timezone && !isValidTimeZone(input.timezone)) {
      return fail("Choose a valid timezone.", 422);
    }

    const enabling = input.bookingEnabled === true || input.notifyEnabled === true;
    if (enabling) {
      const connection = await getConnection(auth.session.user.id);
      if (!connection) {
        return fail("Connect your Google account before turning on automation.", 409);
      }
    }
    if (input.sheetId && !/^[a-zA-Z0-9-_]{20,}$/.test(input.sheetId)) {
      return fail("That doesn't look like a Google Sheet ID. Copy it from the sheet URL.", 422);
    }

    const [updated] = await db
      .update(projectGoogleSettings)
      .set({
        ...(input.bookingEnabled !== undefined ? { bookingEnabled: input.bookingEnabled } : {}),
        ...(input.notifyEnabled !== undefined ? { notifyEnabled: input.notifyEnabled } : {}),
        ...(input.notifyEmail !== undefined ? { notifyEmail: input.notifyEmail } : {}),
        ...(input.sheetId !== undefined ? { sheetId: input.sheetId } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
        ...(input.windowDays !== undefined ? { windowDays: input.windowDays } : {}),
        ...(input.workdayStartHour !== undefined
          ? { workdayStartHour: input.workdayStartHour }
          : {}),
        ...(input.workdayEndHour !== undefined ? { workdayEndHour: input.workdayEndHour } : {}),
        updatedAt: new Date(),
      })
      .where(eq(projectGoogleSettings.projectId, projectId))
      .returning();

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "google.settings.update",
      entityType: "project",
      entityId: projectId,
      metadata: { keys: Object.keys(input) },
    });

    return ok({ settings: serializeGoogleSettings(updated!) });
  } catch (err) {
    return handleError(err);
  }
}
