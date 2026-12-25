import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import {
  getConnection,
  getOwnedProject,
  getProjectSettings,
  googleConfigured,
  googleRedirectUri,
  hasRequiredGoogleScopes,
  serializeGoogleSettings,
} from "@/lib/google";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

export async function GET(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = z.coerce
      .number()
      .int()
      .positive()
      .safeParse(new URL(req.url).searchParams.get("projectId"));
    if (!projectId.success) return fail("Invalid project.", 400);

    const project = await getOwnedProject(projectId.data, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const [connection, settings, plan] = await Promise.all([
      getConnection(auth.session.user.id),
      getProjectSettings(project.id),
      getUserPlan(auth.session.user.id),
    ]);

    return ok({
      configured: googleConfigured(),
      redirectUri: googleRedirectUri(req),
      connection: connection
        ? {
            connected: true,
            email: connection.email,
            scopeReady: hasRequiredGoogleScopes(connection.scope),
            connectedAt: connection.createdAt,
          }
        : { connected: false },
      settings: serializeGoogleSettings(settings),
      plan: {
        hasAccess: plan.hasAccess,
        planName: plan.planName,
        features: {
          calendarBooking: hasPlanFeature(plan, "calendarBooking"),
          gmailSheets: hasPlanFeature(plan, "gmailSheets"),
        },
      },
    });
  } catch (err) {
    return handleError(err);
  }
}
