import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { getOwnedProject, getProjectAvailability } from "@/lib/google";

async function projectIdFrom(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(id);
  return parsed.success ? parsed.data : null;
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const result = await getProjectAvailability(projectId);
    if (!result.ok) return ok({ available: false, reason: result.reason, slots: [] });
    return ok({
      available: true,
      timezone: result.timezone,
      durationMinutes: result.durationMinutes,
      slots: result.slots,
    });
  } catch (err) {
    return handleError(err);
  }
}
