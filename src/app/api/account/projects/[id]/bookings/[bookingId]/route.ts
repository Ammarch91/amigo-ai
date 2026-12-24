import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import {
  cancelBookingRow,
  getOwnedBooking,
  getOwnedProject,
  rescheduleBookingRow,
  serializeBooking,
} from "@/lib/google";

async function idsFrom(context: { params: Promise<{ id: string; bookingId: string }> }) {
  const { id, bookingId } = await context.params;
  const projectId = z.coerce.number().int().positive().safeParse(id);
  const booking = z.coerce.number().int().positive().safeParse(bookingId);
  if (!projectId.success || !booking.success) return null;
  return { projectId: projectId.data, bookingId: booking.data };
}

const schema = z.union([
  z.object({ action: z.literal("cancel") }),
  z.object({ startAt: z.string().trim().min(1) }),
]);

export async function PATCH(req: Request, context: { params: Promise<{ id: string; bookingId: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const ids = await idsFrom(context);
    if (!ids) return fail("Invalid booking.", 400);
    const project = await getOwnedProject(ids.projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const booking = await getOwnedBooking(ids.bookingId, ids.projectId, auth.session.user.id);
    if (!booking) return fail("Booking not found.", 404);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose to cancel or pick a new time.", 422);

    if ("action" in parsed.data) {
      const result = await cancelBookingRow(booking);
      if (result.alreadyCancelled) return fail("This booking is already cancelled.", 409);
      await audit({
        actorId: auth.session.user.id,
        actorRole: "customer",
        action: "booking.cancel",
        entityType: "booking",
        entityId: booking.id,
        metadata: { projectId: ids.projectId, calendarSynced: result.calendarSynced },
      });
      return ok({ booking: { ...serializeBooking(booking), status: "cancelled" }, calendarSynced: result.calendarSynced });
    }

    const startAt = new Date(parsed.data.startAt);
    if (Number.isNaN(startAt.getTime())) return fail("Choose a valid time.", 422);

    const result = await rescheduleBookingRow(booking, startAt);
    if (!result.ok) {
      const message =
        result.reason === "slot_unavailable"
          ? "That time is no longer available. Pick another slot."
          : result.reason === "booking_disabled"
            ? "Turn calendar booking on before rescheduling."
            : result.reason === "not_connected"
              ? "Reconnect your Google account to reschedule."
              : "This booking can't be moved.";
      return fail(message, 409);
    }

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "booking.reschedule",
      entityType: "booking",
      entityId: booking.id,
      metadata: { projectId: ids.projectId, startAt: startAt.toISOString() },
    });
    return ok({ booking: serializeBooking(result.booking) });
  } catch (err) {
    return handleError(err);
  }
}
