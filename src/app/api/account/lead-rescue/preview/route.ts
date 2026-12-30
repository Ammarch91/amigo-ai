import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { leads } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { getOwnedProject } from "@/lib/google";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import { campaignFromRow, draftRescueEmail, getCampaign } from "@/lib/lead-rescue";

const schema = z.object({
  projectId: z.number().int().positive(),
  stepIndex: z.number().int().min(0).max(4).default(0),
  leadId: z.number().int().positive().optional(),
});

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a valid assistant and step.", 422);
    const { projectId, stepIndex } = parsed.data;

    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Assistant not found.", 404);

    const plan = await getUserPlan(auth.session.user.id);
    if (!hasPlanFeature(plan, "leadRescue")) {
      return fail("Lead Rescue isn't included in your current plan.", 402);
    }

    let leadId = parsed.data.leadId;
    if (leadId) {
      const owned = await db
        .select({ id: leads.id })
        .from(leads)
        .where(and(eq(leads.id, leadId), eq(leads.projectId, projectId)))
        .limit(1);
      if (!owned[0]) return fail("Lead not found for this assistant.", 404);
    } else {
      const rows = await db
        .select({ id: leads.id })
        .from(leads)
        .where(eq(leads.projectId, projectId))
        .orderBy(desc(leads.createdAt))
        .limit(1);
      if (!rows[0]) {
        return fail("Capture a lead first so the preview can be personalised.", 404);
      }
      leadId = rows[0].id;
    }

    const campaign = campaignFromRow(await getCampaign(projectId));
    const draft = await draftRescueEmail({
      projectId,
      leadId,
      stepIndex,
      campaign: { steps: campaign.steps, tone: campaign.tone, fromName: campaign.fromName },
    });

    return ok({ ...draft, stepIndex, leadId });
  } catch (err) {
    return handleError(err);
  }
}
