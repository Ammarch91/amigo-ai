import { z } from "zod";
import { requireAdminSession, fail, handleError, ok, logAdminAction } from "@/lib/api";
import { cancelBookingRow, getBookingById, serializeBooking } from "@/lib/google";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const { id } = await context.params;
    const parsedId = z.coerce.number().int().positive().safeParse(id);
    if (!parsedId.success) return fail("Invalid booking.", 400);

    const body = z.object({ action: z.literal("cancel") }).safeParse(await req.json());
    if (!body.success) return fail("Unsupported booking action.", 422);

    const booking = await getBookingById(parsedId.data);
    if (!booking) return fail("Booking not found.", 404);

    const result = await cancelBookingRow(booking);
    if (result.alreadyCancelled) return fail("This booking is already cancelled.", 409);

    await logAdminAction(
      auth.session.user.id,
      "booking.cancel",
      "booking",
      booking.id,
      { projectId: booking.projectId, calendarSynced: result.calendarSynced },
    );

    return ok({
      booking: { ...serializeBooking(booking), status: "cancelled" },
      calendarSynced: result.calendarSynced,
    });
  } catch (err) {
    return handleError(err);
  }
}
