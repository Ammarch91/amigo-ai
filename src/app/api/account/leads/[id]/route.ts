import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { leads, projects } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { leadStatusSchema } from "@/lib/leads";
import { stopRescueForLead } from "@/lib/lead-rescue";

const schema = z.object({ status: leadStatusSchema });

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const { id } = await context.params;
    const leadId = z.coerce.number().int().positive().safeParse(id);
    if (!leadId.success) return fail("Invalid lead.", 400);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a valid lead status.", 422);

    const owned = await db
      .select({ id: leads.id })
      .from(leads)
      .innerJoin(projects, eq(leads.projectId, projects.id))
      .where(and(eq(leads.id, leadId.data), eq(projects.customerId, auth.session.user.id)))
      .limit(1);
    if (!owned[0]) return fail("Lead not found.", 404);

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
          detail: `Lead status changed to "${updated.status}".`,
        });
      } catch (err) {
        console.error("[lead-rescue] status stop failed", err);
      }
    }

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "lead.status",
      entityType: "lead",
      entityId: updated.id,
      metadata: { status: updated.status, projectId: updated.projectId },
    });
    return ok({ id: updated.id, status: updated.status });
  } catch (err) {
    return handleError(err);
  }
}
