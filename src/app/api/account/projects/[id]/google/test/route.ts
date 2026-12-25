import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import {
  getAccessToken,
  getOwnedProject,
  getProjectSettings,
  googleConfigured,
  sendGmail,
} from "@/lib/google";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

async function projectIdFrom(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(id);
  return parsed.success ? parsed.data : null;
}

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    if (!googleConfigured()) return fail("Google isn't configured on this server yet.", 503);

    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const plan = await getUserPlan(auth.session.user.id);
    if (!hasPlanFeature(plan, "gmailSheets")) {
      return fail("Gmail and Google Sheets integrations require the Growth plan or higher.", 402);
    }

    const token = await getAccessToken(auth.session.user.id);
    if (!token) return fail("Connect your Google account first.", 409);

    const settings = await getProjectSettings(projectId);
    const recipient = settings.notifyEmail.trim() || token.connection.email;
    if (!recipient) {
      return fail("Add a notification email before sending a test.", 422);
    }

    await sendGmail({
      accessToken: token.accessToken,
      to: recipient,
      subject: "BotFlow AI test notification",
      body: `This is a test notification for "${project.title}". If you can read this, Gmail delivery is working.`,
    });

    return ok({ sent: true, to: recipient });
  } catch (err) {
    return handleError(err);
  }
}
