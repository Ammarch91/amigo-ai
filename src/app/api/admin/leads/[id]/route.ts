import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { leads } from "@/lib/schema";
import { fail, handleError, logAdminAction, ok, requireAdminSession } from "@/lib/api";
import { leadStatusSchema } from "@/lib/leads";
import { stopRescueForLead } from "@/lib/lead-rescue";

const schema = z.object({ status: leadStatusSchema });

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const { id } = await context.params;
    const leadId = z.coerce.number().int().positive().safeParse(id);
    if (!leadId.success) return fail("Invalid lead.", 400);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a valid lead status.", 422);

    const [updated] = await db
      .update(leads)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(leads.id, leadId.data))
      .returning();
    if (!updated) return fail("Lead not found.", 404);

    if (updated.status !== "new") {
      try {
        await stopRescueForLead({
          leadId: updated.id,
          reason: "status_changed",
          detail: `Admin set the lead status to "${updated.status}".`,
        });
      } catch (err) {
        console.error("[lead-rescue] status stop failed", err);
      }
    }

    await logAdminAction(auth.session.user.id, "lead.status", "lead", updated.id, {
      status: updated.status,
      projectId: updated.projectId,
    });
    return ok({ id: updated.id, status: updated.status });
  } catch (err) {
    return handleError(err);
  }
}
