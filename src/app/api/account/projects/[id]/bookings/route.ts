import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import {
  getOwnedProject,
  listProjectBookings,
  serializeBooking,
} from "@/lib/google";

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

    const rows = await listProjectBookings(projectId);
    const now = Date.now();
    return ok({
      bookings: rows.map(serializeBooking),
      upcoming: rows.filter(
        (row) => row.status === "confirmed" && row.startAt.getTime() >= now,
      ).length,
    });
  } catch (err) {
    return handleError(err);
  }
}
