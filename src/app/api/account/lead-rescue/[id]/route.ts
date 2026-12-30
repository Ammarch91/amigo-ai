import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { leadRescueEnrollments, projects } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import {
  runEnrollmentNow,
  setEnrollmentStatus,
  type EnrollmentAction,
} from "@/lib/lead-rescue";

const schema = z.object({
  action: z.enum(["pause", "resume", "stop", "run_now"]),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const { id } = await context.params;
    const enrollmentId = z.coerce.number().int().positive().safeParse(id);
    if (!enrollmentId.success) return fail("Invalid follow-up sequence.", 400);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a valid action.", 422);

    const rows = await db
      .select({ enrollment: leadRescueEnrollments })
      .from(leadRescueEnrollments)
      .innerJoin(projects, eq(leadRescueEnrollments.projectId, projects.id))
      .where(
        and(
          eq(leadRescueEnrollments.id, enrollmentId.data),
          eq(projects.customerId, auth.session.user.id),
        ),
      )
      .limit(1);
    const enrollment = rows[0]?.enrollment;
    if (!enrollment) return fail("Follow-up sequence not found.", 404);

    if (parsed.data.action === "run_now") {
      const result = await runEnrollmentNow(enrollment.id);
      if (!result.ok) return fail(result.message ?? "Could not send the follow-up.", 409);
      await audit({
        actorId: auth.session.user.id,
        actorRole: "customer",
        action: "lead_rescue.run_now",
        entityType: "lead_rescue_enrollment",
        entityId: enrollment.id,
        metadata: { projectId: enrollment.projectId, outcome: result.outcome },
      });
      return ok({ status: "active", outcome: result.outcome });
    }

    const result = await setEnrollmentStatus({
      enrollmentId: enrollment.id,
      projectId: enrollment.projectId,
      action: parsed.data.action as EnrollmentAction,
    });
    if (!result.ok) return fail(result.message ?? "Could not update the sequence.", 409);

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: `lead_rescue.${parsed.data.action}`,
      entityType: "lead_rescue_enrollment",
      entityId: enrollment.id,
      metadata: { projectId: enrollment.projectId },
    });
    return ok({ status: result.status });
  } catch (err) {
    return handleError(err);
  }
}
