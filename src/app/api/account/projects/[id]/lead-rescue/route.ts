import { z } from "zod";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { leadRescueCampaigns } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getOwnedProject } from "@/lib/google";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import {
  backfillEnrollments,
  campaignFromRow,
  ensureCampaign,
  getCampaign,
  getRescueUsage,
  isValidTimeZone,
  normalizeSteps,
} from "@/lib/lead-rescue";

const stepSchema = z.object({
  hours: z.number().int().min(1).max(24 * 60),
  subject: z.string().trim().max(200).default(""),
  body: z.string().trim().max(4000).default(""),
});

const schema = z.object({
  enabled: z.boolean(),
  steps: z.array(stepSchema).min(1).max(5),
  maxEmails: z.number().int().min(1).max(5),
  dailyLimit: z.number().int().min(1).max(200),
  tone: z.string().trim().max(40).default(""),
  timezone: z.string().trim().max(60).default("UTC"),
  workdayStartHour: z.number().int().min(0).max(23),
  workdayEndHour: z.number().int().min(1).max(24),
  fromName: z.string().trim().max(120).default(""),
});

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
    if (!projectId) return fail("Invalid assistant.", 400);
    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Assistant not found.", 404);
    const campaign = await getCampaign(projectId);
    const usage = await getRescueUsage(projectId);
    return ok({ campaign: campaignFromRow(campaign), usage });
  } catch (err) {
    return handleError(err);
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid assistant.", 400);
    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Assistant not found.", 404);

    const plan = await getUserPlan(auth.session.user.id);
    if (!hasPlanFeature(plan, "leadRescue")) {
      return fail("Lead Rescue isn't included in your current plan.", 402);
    }

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check the campaign settings.", 422);
    }
    const data = parsed.data;
    if (!isValidTimeZone(data.timezone)) return fail("Choose a valid timezone.", 422);
    if (data.workdayEndHour <= data.workdayStartHour) {
      return fail("The sending window must end after it starts.", 422);
    }
    for (let i = 1; i < data.steps.length; i += 1) {
      if (data.steps[i].hours <= data.steps[i - 1].hours) {
        return fail("Each follow-up delay must be later than the previous one.", 422);
      }
    }
    if (data.enabled && data.steps.length === 0) {
      return fail("Add at least one follow-up before enabling the campaign.", 422);
    }

    const campaign = await ensureCampaign(projectId);
    const [updated] = await db
      .update(leadRescueCampaigns)
      .set({
        enabled: data.enabled,
        steps: normalizeSteps(data.steps),
        maxEmails: data.maxEmails,
        dailyLimit: data.dailyLimit,
        tone: data.tone,
        timezone: data.timezone,
        workdayStartHour: data.workdayStartHour,
        workdayEndHour: data.workdayEndHour,
        fromName: data.fromName,
        updatedAt: new Date(),
      })
      .where(eq(leadRescueCampaigns.id, campaign.id))
      .returning();
    if (!updated) return fail("Could not save the campaign.", 500);

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "lead_rescue.campaign_update",
      entityType: "lead_rescue_campaign",
      entityId: updated.id,
      metadata: {
        projectId,
        enabled: updated.enabled,
        steps: updated.steps.map((step) => step.hours),
        dailyLimit: updated.dailyLimit,
      },
    });

    if (updated.enabled) {
      after(async () => {
        try {
          await backfillEnrollments({ projectId });
        } catch (err) {
          console.error("[lead-rescue] backfill failed", err);
        }
      });
    }

    return ok({ campaign: campaignFromRow(updated) });
  } catch (err) {
    return handleError(err);
  }
}
