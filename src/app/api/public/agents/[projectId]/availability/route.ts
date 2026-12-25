import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents } from "@/lib/schema";
import { fail, ok } from "@/lib/api";
import { getProjectAvailability } from "@/lib/google";
import { getProjectOwnerPlan, hasPlanFeature } from "@/lib/plans";

async function projectIdFrom(context: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(projectId);
  return parsed.success ? parsed.data : null;
}

export async function GET(_req: Request, context: { params: Promise<{ projectId: string }> }) {
  const projectId = await projectIdFrom(context);
  if (!projectId) return fail("Chat not found.", 404);

  try {
    const published = await db
      .select({ id: agents.id })
      .from(agents)
      .where(and(eq(agents.projectId, projectId), eq(agents.status, "ready")))
      .limit(1);
    if (!published[0]) return fail("Booking isn't available for this chat.", 404);

    const plan = await getProjectOwnerPlan(projectId);
    if (!plan || !hasPlanFeature(plan, "calendarBooking")) {
      return ok({ available: false, reason: "plan", slots: [] });
    }

    const result = await getProjectAvailability(projectId);
    if (!result.ok) {
      return ok({ available: false, reason: result.reason, slots: [] });
    }
    return ok({
      available: true,
      timezone: result.timezone,
      durationMinutes: result.durationMinutes,
      slots: result.slots,
    });
  } catch (err) {
    console.error("[public-availability]", err);
    return ok({ available: false, reason: "error", slots: [] });
  }
}
