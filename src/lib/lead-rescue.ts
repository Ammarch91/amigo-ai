import { createHmac, timingSafeEqual } from "crypto";
import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "./db";
import {
  agents,
  bookings,
  leadRescueCampaigns,
  leadRescueEnrollments,
  leadRescueEvents,
  leadRescueMessages,
  leadSuppressions,
  leads,
  projects,
  user,
} from "./schema";
import {
  getProjectOwnerId,
  getProjectOwnerPlan,
  getUserPlan,
  hasPlanFeature,
  startOfUtcMonth,
} from "./plans";
import { sendEmail } from "./email";
import { aiConfigured, chatCompletion } from "./ai";
import { getAccessToken, getConnection, sendGmail } from "./google";
import { appUrl } from "./app-url";
import { isStaging } from "./environment";
import { renderLeadRescueEmail } from "./email-html";
import { notify } from "./notifications";

export type RescueStep = { hours: number; subject: string; body: string };
export type CampaignRow = typeof leadRescueCampaigns.$inferSelect;
export type EnrollmentRow = typeof leadRescueEnrollments.$inferSelect;
export type MessageRow = typeof leadRescueMessages.$inferSelect;
export type EventRow = typeof leadRescueEvents.$inferSelect;

export type EnrollmentStatus = "active" | "paused" | "stopped" | "completed";
export type MessageStatus = "pending" | "sent" | "failed" | "simulated";

export const MAX_RESCUE_STEPS = 5;
export const MAX_SEND_ATTEMPTS = 3;
export const RETRY_DELAY_MS = 15 * 60 * 1000;
export const CLAIM_WINDOW_MS = 15 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export const DEFAULT_RESCUE_STEPS: RescueStep[] = [
  { hours: 24, subject: "", body: "" },
  { hours: 72, subject: "", body: "" },
  { hours: 168, subject: "", body: "" },
];

export const DEFAULT_MAX_EMAILS = 3;
export const DEFAULT_DAILY_LIMIT = 25;

export const RESCUE_TEMPLATE_PLACEHOLDERS = [
  "{first_name}",
  "{business_name}",
  "{agent_name}",
];

export type RescueWindow = {
  timezone: string;
  workdayStartHour: number;
  workdayEndHour: number;
};

/* ------------------------------------------------------------------ */
/* Timezone helpers (self-contained so this module stays testable)     */
/* ------------------------------------------------------------------ */

export function isValidTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

function tzOffsetMs(date: Date, timeZone: string) {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - date.getTime();
}

export function zonedDateToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
) {
  const wallClock = Date.UTC(year, month - 1, day, hour, minute, 0);
  let candidate = wallClock;
  for (let i = 0; i < 3; i += 1) {
    candidate = wallClock - tzOffsetMs(new Date(candidate), timeZone);
  }
  return new Date(candidate);
}

export function startOfZonedDay(date: Date, timeZone: string) {
  const p = zonedParts(date, timeZone);
  return zonedDateToUtc(p.year, p.month, p.day, 0, 0, timeZone);
}

/**
 * Move a timestamp into the allowed sending window for the campaign timezone.
 * If the time is before the window it moves forward to the window start; if it
 * is after the window it moves to the start of the next day's window.
 */
export function adjustToSendWindow(date: Date, window: RescueWindow) {
  const startHour = Math.min(23, Math.max(0, Math.round(window.workdayStartHour)));
  const endHour = Math.min(24, Math.max(0, Math.round(window.workdayEndHour)));
  if (endHour <= startHour) return date;
  const p = zonedParts(date, window.timezone);
  const minutes = p.hour * 60 + p.minute;
  if (minutes < startHour * 60) {
    return zonedDateToUtc(p.year, p.month, p.day, startHour, 0, window.timezone);
  }
  if (minutes >= endHour * 60) {
    const tomorrowNoon = new Date(
      zonedDateToUtc(p.year, p.month, p.day, 12, 0, window.timezone).getTime() + 24 * HOUR_MS,
    );
    const np = zonedParts(tomorrowNoon, window.timezone);
    return zonedDateToUtc(np.year, np.month, np.day, startHour, 0, window.timezone);
  }
  return date;
}

export function nextSendAtForStep(enrolledAt: Date, step: RescueStep, window: RescueWindow) {
  return adjustToSendWindow(new Date(enrolledAt.getTime() + step.hours * HOUR_MS), window);
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

export function normalizeSteps(input: unknown): RescueStep[] {
  const raw = Array.isArray(input) ? input : [];
  const steps: RescueStep[] = [];
  let lastHours = 0;
  for (const item of raw.slice(0, MAX_RESCUE_STEPS)) {
    if (!item || typeof item !== "object") continue;
    const value = item as Partial<RescueStep>;
    const hours = Math.round(Number(value.hours));
    if (!Number.isFinite(hours) || hours < 1) continue;
    const bounded = Math.min(hours, 24 * 60);
    const subject = typeof value.subject === "string" ? value.subject.trim().slice(0, 200) : "";
    const body = typeof value.body === "string" ? value.body.trim().slice(0, 4000) : "";
    if (bounded <= lastHours) continue;
    steps.push({ hours: bounded, subject, body });
    lastHours = bounded;
  }
  if (steps.length === 0) return DEFAULT_RESCUE_STEPS.map((step) => ({ ...step }));
  return steps;
}

export function campaignWindow(campaign: {
  timezone: string;
  workdayStartHour: number;
  workdayEndHour: number;
}): RescueWindow {
  return {
    timezone: isValidTimeZone(campaign.timezone) ? campaign.timezone : "UTC",
    workdayStartHour: campaign.workdayStartHour,
    workdayEndHour: campaign.workdayEndHour,
  };
}

/* ------------------------------------------------------------------ */
/* Unsubscribe tokens                                                  */
/* ------------------------------------------------------------------ */

function rescueSecret() {
  return (
    process.env.LEAD_RESCUE_SECRET ||
    process.env.BETTER_AUTH_SECRET ||
    "lead-rescue-development-secret"
  );
}

function signRescueEnrollment(enrollmentId: number) {
  return createHmac("sha256", rescueSecret())
    .update(`lead-rescue:${enrollmentId}`)
    .digest("base64url");
}

export function unsubscribeToken(enrollmentId: number) {
  return `${enrollmentId}.${signRescueEnrollment(enrollmentId)}`;
}

export function parseUnsubscribeToken(token: string): number | null {
  const [idPart, signature] = token.split(".");
  const id = Number(idPart);
  if (!Number.isInteger(id) || id <= 0 || !signature) return null;
  const expected = signRescueEnrollment(id);
  const provided = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (provided.length !== expectedBuffer.length) return null;
  if (!timingSafeEqual(provided, expectedBuffer)) return null;
  return id;
}

export function unsubscribeUrl(enrollmentId: number) {
  return appUrl(`/api/lead-rescue/unsubscribe?token=${unsubscribeToken(enrollmentId)}`);
}

/* ------------------------------------------------------------------ */
/* Inbound replies (Reply-To addressing)                               */
/* ------------------------------------------------------------------ */

function signReplyEnrollment(enrollmentId: number) {
  return createHmac("sha256", rescueSecret())
    .update(`lead-rescue-reply:${enrollmentId}`)
    .digest("base64url");
}

export function replyToken(enrollmentId: number) {
  return `${enrollmentId}.${signReplyEnrollment(enrollmentId)}`;
}

export function parseReplyToken(token: string): number | null {
  const cleaned = token.trim().replace(/^reply\+/i, "").replace(/[),.;>]+$/, "");
  const [idPart, signature] = cleaned.split(".");
  const id = Number(idPart);
  if (!Number.isInteger(id) || id <= 0 || !signature) return null;
  const expected = Buffer.from(signReplyEnrollment(id));
  const provided = Buffer.from(signature);
  if (provided.length !== expected.length) return null;
  if (!timingSafeEqual(provided, expected)) return null;
  return id;
}

export function inboundReplyDomain() {
  return (process.env.LEAD_RESCUE_INBOUND_DOMAIN ?? "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
}

/**
 * Reply-To address for a given enrollment, or "" when inbound replies are not
 * configured (the email then simply replies to the sender).
 */
export type ReplyDetection = {
  inboundDomain: string;
  webhookSecretConfigured: boolean;
  ready: boolean;
};

/**
 * Whether a lead replying to a follow-up can be detected. Both the inbound
 * domain (for the Reply-To address) and the webhook secret are required.
 */
export function replyDetectionStatus(): ReplyDetection {
  const inboundDomain = inboundReplyDomain();
  const webhookSecretConfigured = Boolean(
    process.env.LEAD_RESCUE_WEBHOOK_SECRET?.trim() || process.env.CRON_SECRET?.trim(),
  );
  return {
    inboundDomain,
    webhookSecretConfigured,
    ready: Boolean(inboundDomain) && webhookSecretConfigured,
  };
}

export function replyToAddress(enrollmentId: number) {
  const domain = inboundReplyDomain();
  if (!domain) return "";
  return `reply+${replyToken(enrollmentId)}@${domain}`;
}

export function stopEnrollmentForReply(enrollmentId: number): Promise<{ stopped: number }> {
  return (async () => {
    const rows = await db
      .select({
        id: leadRescueEnrollments.id,
        projectId: leadRescueEnrollments.projectId,
        leadId: leadRescueEnrollments.leadId,
        status: leadRescueEnrollments.status,
        stopReason: leadRescueEnrollments.stopReason,
      })
      .from(leadRescueEnrollments)
      .where(eq(leadRescueEnrollments.id, enrollmentId))
      .limit(1);
    const enrollment = rows[0];
    if (!enrollment) return { stopped: 0 };
    if (enrollment.status !== "active" && enrollment.status !== "paused") {
      return { stopped: 0 };
    }
    await db
      .update(leadRescueEnrollments)
      .set({ status: "stopped", stopReason: "replied", updatedAt: new Date() })
      .where(eq(leadRescueEnrollments.id, enrollment.id));
    await recordEvent({
      projectId: enrollment.projectId,
      leadId: enrollment.leadId,
      enrollmentId: enrollment.id,
      type: "stopped",
      detail: "Lead replied to a follow-up email.",
    });

    const ownerId = await getProjectOwnerId(enrollment.projectId);
    if (ownerId) {
      const leadRows = await db
        .select({ name: leads.name })
        .from(leads)
        .where(eq(leads.id, enrollment.leadId))
        .limit(1);
      const leadName = leadRows[0]?.name?.trim() || "A lead";
      await notify({
        audience: "customer",
        userId: ownerId,
        type: "rescue_replied",
        title: `${leadName} replied to your rescue email`,
        body: "We stopped the follow-up sequence so you can take over the conversation.",
        link: "/dashboard/leads",
      });
    }

    return { stopped: 1 };
  })();
}

/* ------------------------------------------------------------------ */
/* DB helpers                                                          */
/* ------------------------------------------------------------------ */

export async function getCampaign(projectId: number) {
  const rows = await db
    .select()
    .from(leadRescueCampaigns)
    .where(eq(leadRescueCampaigns.projectId, projectId))
    .limit(1);
  return rows[0] ?? null;
}

export async function ensureCampaign(projectId: number): Promise<CampaignRow> {
  const existing = await getCampaign(projectId);
  if (existing) return existing;
  const [created] = await db
    .insert(leadRescueCampaigns)
    .values({
      projectId,
      enabled: false,
      steps: DEFAULT_RESCUE_STEPS,
      maxEmails: DEFAULT_MAX_EMAILS,
      dailyLimit: DEFAULT_DAILY_LIMIT,
      timezone: "UTC",
      workdayStartHour: 9,
      workdayEndHour: 17,
    })
    .onConflictDoNothing({ target: leadRescueCampaigns.projectId })
    .returning();
  if (created) return created;
  const row = await getCampaign(projectId);
  if (!row) throw new Error("Could not prepare the Lead Rescue campaign.");
  return row;
}

export function campaignFromRow(row: CampaignRow | null) {
  return {
    enabled: row?.enabled ?? false,
    steps: normalizeSteps(row?.steps ?? DEFAULT_RESCUE_STEPS),
    maxEmails: row?.maxEmails ?? DEFAULT_MAX_EMAILS,
    dailyLimit: row?.dailyLimit ?? DEFAULT_DAILY_LIMIT,
    tone: row?.tone ?? "",
    timezone: row?.timezone ?? "UTC",
    workdayStartHour: row?.workdayStartHour ?? 9,
    workdayEndHour: row?.workdayEndHour ?? 17,
    fromName: row?.fromName ?? "",
  };
}

async function recordEvent(input: {
  projectId: number;
  leadId?: number | null;
  enrollmentId?: number | null;
  type: string;
  detail?: string;
}) {
  await db.insert(leadRescueEvents).values({
    projectId: input.projectId,
    leadId: input.leadId ?? null,
    enrollmentId: input.enrollmentId ?? null,
    type: input.type,
    detail: input.detail ?? "",
  });
}

export async function isSuppressed(projectId: number, email: string) {
  const rows = await db
    .select({ id: leadSuppressions.id })
    .from(leadSuppressions)
    .where(
      and(
        eq(leadSuppressions.projectId, projectId),
        sql`lower(${leadSuppressions.email}) = ${email.trim().toLowerCase()}`,
      ),
    )
    .limit(1);
  return Boolean(rows[0]);
}

async function countOwnerEnrollmentsThisMonth(ownerId: string) {
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(leadRescueEnrollments)
    .innerJoin(projects, eq(leadRescueEnrollments.projectId, projects.id))
    .where(
      and(
        eq(projects.customerId, ownerId),
        gte(leadRescueEnrollments.createdAt, startOfUtcMonth()),
      ),
    );
  return Number(row?.count ?? 0);
}

export async function getRescueUsage(projectId: number) {
  const plan = await getProjectOwnerPlan(projectId);
  const ownerId = await getProjectOwnerId(projectId);
  const limit = plan?.limits.leadRescueMaxLeads ?? null;
  const used = ownerId ? await countOwnerEnrollmentsThisMonth(ownerId) : 0;
  return {
    limit,
    used,
    included: Boolean(plan && hasPlanFeature(plan, "leadRescue")),
  };
}

export async function getLeadRescueUsageForUser(userId: string) {
  const plan = await getUserPlan(userId);
  const used = await countOwnerEnrollmentsThisMonth(userId);
  return {
    used,
    limit: plan.limits.leadRescueMaxLeads,
    included: hasPlanFeature(plan, "leadRescue"),
  };
}

async function countSentToday(projectId: number, timezone: string, now: Date) {
  const dayStart = startOfZonedDay(now, isValidTimeZone(timezone) ? timezone : "UTC");
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(leadRescueMessages)
    .where(
      and(
        eq(leadRescueMessages.projectId, projectId),
        inArray(leadRescueMessages.status, ["sent", "simulated"]),
        gte(leadRescueMessages.sentAt, dayStart),
      ),
    );
  return Number(row?.count ?? 0);
}

/* ------------------------------------------------------------------ */
/* Enrollment                                                          */
/* ------------------------------------------------------------------ */

export type EnrollResult = {
  enrolled: boolean;
  reason?:
    | "plan"
    | "disabled"
    | "ineligible"
    | "suppressed"
    | "booked"
    | "already_enrolled"
    | "limit";
  enrollmentId?: number;
};

export async function maybeEnrollLead(input: {
  projectId: number;
  leadId: number;
}): Promise<EnrollResult> {
  const plan = await getProjectOwnerPlan(input.projectId);
  if (!plan || !hasPlanFeature(plan, "leadRescue")) {
    return { enrolled: false, reason: "plan" };
  }
  const campaign = await getCampaign(input.projectId);
  if (!campaign || !campaign.enabled) return { enrolled: false, reason: "disabled" };

  const rows = await db
    .select({ id: leads.id, email: leads.email, status: leads.status })
    .from(leads)
    .where(and(eq(leads.id, input.leadId), eq(leads.projectId, input.projectId)))
    .limit(1);
  const lead = rows[0];
  if (!lead || lead.status !== "new") return { enrolled: false, reason: "ineligible" };

  if (await isSuppressed(input.projectId, lead.email)) {
    return { enrolled: false, reason: "suppressed" };
  }

  const existing = await db
    .select({ id: leadRescueEnrollments.id })
    .from(leadRescueEnrollments)
    .where(eq(leadRescueEnrollments.leadId, lead.id))
    .limit(1);
  if (existing[0]) return { enrolled: false, reason: "already_enrolled" };

  const booked = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.leadId, lead.id))
    .limit(1);
  if (booked[0]) return { enrolled: false, reason: "booked" };

  const limit = plan.limits.leadRescueMaxLeads;
  if (limit !== null && limit <= 0) return { enrolled: false, reason: "plan" };
  const ownerId = await getProjectOwnerId(input.projectId);
  if (!ownerId) return { enrolled: false, reason: "plan" };
  if (limit !== null && (await countOwnerEnrollmentsThisMonth(ownerId)) >= limit) {
    return { enrolled: false, reason: "limit" };
  }

  const steps = normalizeSteps(campaign.steps);
  const now = new Date();
  const window = campaignWindow(campaign);
  const nextSendAt = nextSendAtForStep(now, steps[0], window);

  const [created] = await db
    .insert(leadRescueEnrollments)
    .values({
      projectId: input.projectId,
      campaignId: campaign.id,
      leadId: lead.id,
      status: "active",
      stepIndex: 0,
      nextSendAt,
    })
    .onConflictDoNothing({ target: leadRescueEnrollments.leadId })
    .returning();
  if (!created) return { enrolled: false, reason: "already_enrolled" };

  await recordEvent({
    projectId: input.projectId,
    leadId: lead.id,
    enrollmentId: created.id,
    type: "enrolled",
    detail: `First follow-up scheduled for ${nextSendAt.toISOString()}.`,
  });
  return { enrolled: true, enrollmentId: created.id };
}

export type StopResult = { stopped: number };

export async function stopRescueForLead(input: {
  leadId: number;
  reason: string;
  detail?: string;
}): Promise<StopResult> {
  const rows = await db
    .update(leadRescueEnrollments)
    .set({
      status: "stopped",
      stopReason: input.reason,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(leadRescueEnrollments.leadId, input.leadId),
        inArray(leadRescueEnrollments.status, ["active", "paused"]),
      ),
    )
    .returning({
      id: leadRescueEnrollments.id,
      projectId: leadRescueEnrollments.projectId,
      leadId: leadRescueEnrollments.leadId,
    });
  for (const row of rows) {
    await recordEvent({
      projectId: row.projectId,
      leadId: row.leadId,
      enrollmentId: row.id,
      type: "stopped",
      detail: input.detail ?? input.reason,
    });
  }
  return { stopped: rows.length };
}

export async function stopRescueByEmail(input: {
  email: string;
  reason: string;
  projectId?: number;
  detail?: string;
}): Promise<StopResult> {
  const email = input.email.trim().toLowerCase();
  if (!email) return { stopped: 0 };
  const conditions = [
    inArray(leadRescueEnrollments.status, ["active", "paused"]),
    sql`lower(${leads.email}) = ${email}`,
  ];
  if (input.projectId) conditions.push(eq(leadRescueEnrollments.projectId, input.projectId));

  const rows = await db
    .select({
      id: leadRescueEnrollments.id,
      projectId: leadRescueEnrollments.projectId,
      leadId: leadRescueEnrollments.leadId,
    })
    .from(leadRescueEnrollments)
    .innerJoin(leads, eq(leadRescueEnrollments.leadId, leads.id))
    .where(and(...conditions));
  if (rows.length === 0) return { stopped: 0 };

  await db
    .update(leadRescueEnrollments)
    .set({ status: "stopped", stopReason: input.reason, updatedAt: new Date() })
    .where(
      inArray(
        leadRescueEnrollments.id,
        rows.map((row) => row.id),
      ),
    );
  for (const row of rows) {
    await recordEvent({
      projectId: row.projectId,
      leadId: row.leadId,
      enrollmentId: row.id,
      type: "stopped",
      detail: input.detail ?? input.reason,
    });
  }
  return { stopped: rows.length };
}

export async function unsubscribeEnrollment(enrollmentId: number) {
  const rows = await db
    .select({
      id: leadRescueEnrollments.id,
      projectId: leadRescueEnrollments.projectId,
      leadId: leadRescueEnrollments.leadId,
      email: leads.email,
    })
    .from(leadRescueEnrollments)
    .innerJoin(leads, eq(leadRescueEnrollments.leadId, leads.id))
    .where(eq(leadRescueEnrollments.id, enrollmentId))
    .limit(1);
  const row = rows[0];
  if (!row) return { ok: false as const };

  await db
    .insert(leadSuppressions)
    .values({
      projectId: row.projectId,
      email: row.email.trim().toLowerCase(),
      reason: "unsubscribe",
    })
    .onConflictDoNothing({
      target: [leadSuppressions.projectId, leadSuppressions.email],
    });

  await db
    .update(leadRescueEnrollments)
    .set({ status: "stopped", stopReason: "unsubscribed", updatedAt: new Date() })
    .where(eq(leadRescueEnrollments.id, enrollmentId));

  await recordEvent({
    projectId: row.projectId,
    leadId: row.leadId,
    enrollmentId,
    type: "unsubscribed",
    detail: "Lead opted out of follow-ups.",
  });
  return { ok: true as const };
}

export type EnrollmentAction = "pause" | "resume" | "stop";

export async function setEnrollmentStatus(input: {
  enrollmentId: number;
  projectId: number;
  action: EnrollmentAction;
}): Promise<{ ok: boolean; status?: EnrollmentStatus; message?: string }> {
  const rows = await db
    .select()
    .from(leadRescueEnrollments)
    .where(
      and(
        eq(leadRescueEnrollments.id, input.enrollmentId),
        eq(leadRescueEnrollments.projectId, input.projectId),
      ),
    )
    .limit(1);
  const enrollment = rows[0];
  if (!enrollment) return { ok: false, message: "Enrollment not found." };
  if (enrollment.status === "completed" || enrollment.status === "stopped") {
    return { ok: false, message: "This follow-up sequence has already finished." };
  }

  if (input.action === "stop") {
    await db
      .update(leadRescueEnrollments)
      .set({ status: "stopped", stopReason: "manual", updatedAt: new Date() })
      .where(eq(leadRescueEnrollments.id, enrollment.id));
    await recordEvent({
      projectId: enrollment.projectId,
      leadId: enrollment.leadId,
      enrollmentId: enrollment.id,
      type: "stopped",
      detail: "Paused sequence stopped manually.",
    });
    return { ok: true, status: "stopped" };
  }

  if (input.action === "pause") {
    await db
      .update(leadRescueEnrollments)
      .set({ status: "paused", updatedAt: new Date() })
      .where(eq(leadRescueEnrollments.id, enrollment.id));
    await recordEvent({
      projectId: enrollment.projectId,
      leadId: enrollment.leadId,
      enrollmentId: enrollment.id,
      type: "paused",
    });
    return { ok: true, status: "paused" };
  }

  const campaign = await getCampaign(enrollment.projectId);
  const steps = normalizeSteps(campaign?.steps ?? DEFAULT_RESCUE_STEPS);
  const step = steps[Math.min(enrollment.stepIndex, steps.length - 1)] ?? steps[0];
  const window = campaignWindow(
    campaign ?? {
      timezone: "UTC",
      workdayStartHour: 9,
      workdayEndHour: 17,
    },
  );
  const nextSendAt = adjustToSendWindow(new Date(), window);
  await db
    .update(leadRescueEnrollments)
    .set({
      status: "active",
      nextSendAt: nextSendAt.getTime() > Date.now() ? nextSendAt : new Date(),
      updatedAt: new Date(),
    })
    .where(eq(leadRescueEnrollments.id, enrollment.id));
  await recordEvent({
    projectId: enrollment.projectId,
    leadId: enrollment.leadId,
    enrollmentId: enrollment.id,
    type: "resumed",
    detail: `Next email scheduled for ${nextSendAt.toISOString()} (${step.hours}h step).`,
  });
  return { ok: true, status: "active" };
}

/* ------------------------------------------------------------------ */
/* Drafting                                                            */
/* ------------------------------------------------------------------ */

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}

function applyTemplate(text: string, ctx: { leadName: string; business: string; agent: string }) {
  return text
    .replaceAll("{first_name}", firstName(ctx.leadName))
    .replaceAll("{business_name}", ctx.business)
    .replaceAll("{agent_name}", ctx.agent || ctx.business);
}

function fallbackDraft(ctx: {
  leadName: string;
  business: string;
  agent: string;
  stepIndex: number;
  fromName: string;
}) {
  const first = firstName(ctx.leadName);
  const opener =
    ctx.stepIndex <= 0
      ? `Thanks for chatting with ${ctx.business}'s assistant earlier.`
      : `I wanted to circle back on your earlier chat with ${ctx.business}'s assistant.`;
  return {
    subject:
      ctx.stepIndex <= 0
        ? `Following up from ${ctx.business}`
        : `Still here if you need anything from ${ctx.business}`,
    body: [
      `Hi ${first},`,
      "",
      opener,
      "If you still have questions or would like to move forward, just reply to this email and I'll help you out.",
      "",
      "Best,",
      ctx.fromName || ctx.business,
    ].join("\n"),
  };
}

export function parseDraftJson(content: string): { subject: string; body: string } | null {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(content.slice(start, end + 1)) as {
      subject?: unknown;
      body?: unknown;
    };
    const subject = typeof parsed.subject === "string" ? parsed.subject.trim() : "";
    const body = typeof parsed.body === "string" ? parsed.body.trim() : "";
    if (!subject || !body) return null;
    return { subject: subject.slice(0, 160), body: body.slice(0, 3000) };
  } catch {
    return null;
  }
}

export type DraftResult = {
  subject: string;
  body: string;
  source: "template" | "ai" | "fallback";
};

export async function draftRescueEmail(input: {
  projectId: number;
  leadId: number;
  stepIndex: number;
  campaign: {
    steps: RescueStep[];
    tone: string;
    fromName: string;
  };
}): Promise<DraftResult> {
  const steps = normalizeSteps(input.campaign.steps);
  const step = steps[Math.min(input.stepIndex, steps.length - 1)] ?? steps[0];

  const rows = await db
    .select({
      lead: leads,
      agent: agents,
      projectTitle: projects.title,
    })
    .from(leads)
    .innerJoin(projects, eq(leads.projectId, projects.id))
    .leftJoin(agents, eq(leads.agentId, agents.id))
    .where(and(eq(leads.id, input.leadId), eq(leads.projectId, input.projectId)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new Error("Lead not found for this campaign.");

  const business = row.agent?.businessName || row.projectTitle || "our team";
  const agentName = row.agent?.name || "AI assistant";
  const templateCtx = { leadName: row.lead.name, business, agent: agentName };

  if (step.subject.trim() || step.body.trim()) {
    const fallback = fallbackDraft({
      leadName: row.lead.name,
      business,
      agent: agentName,
      stepIndex: input.stepIndex,
      fromName: input.campaign.fromName,
    });
    return {
      subject: applyTemplate(step.subject.trim(), templateCtx) || fallback.subject,
      body: applyTemplate(step.body.trim(), templateCtx) || fallback.body,
      source: "template",
    };
  }

  const fallback = fallbackDraft({
    leadName: row.lead.name,
    business,
    agent: agentName,
    stepIndex: input.stepIndex,
    fromName: input.campaign.fromName,
  });

  if (!aiConfigured()) return { ...fallback, source: "fallback" };

  const prior = await db
    .select({ subject: leadRescueMessages.subject })
    .from(leadRescueMessages)
    .where(eq(leadRescueMessages.leadId, row.lead.id))
    .orderBy(desc(leadRescueMessages.createdAt))
    .limit(3);
  const transcript = (row.lead.transcript ?? [])
    .slice(-8)
    .map((message) => `${message.role === "user" ? "Visitor" : "Assistant"}: ${message.content}`)
    .join("\n");

  const businessInfo = [
    `Business name: ${business}`,
    row.agent?.industry ? `Industry: ${row.agent.industry}` : "",
    row.agent?.goal ? `Business goal: ${row.agent.goal}` : "",
    row.agent?.websiteUrl ? `Website: ${row.agent.websiteUrl}` : "",
    row.agent?.knowledgeBase ? `Knowledge base:\n${row.agent.knowledgeBase.slice(0, 1500)}` : "",
    row.agent?.products?.length
      ? `Products/services:\n${row.agent.products
          .slice(0, 8)
          .map((p) => `- ${p.name}: ${p.description}${p.price ? ` (${p.price})` : ""}`)
          .join("\n")}`
      : "",
    row.agent?.faqs?.length
      ? `FAQs:\n${row.agent.faqs
          .slice(0, 6)
          .map((f) => `Q: ${f.question}\nA: ${f.answer}`)
          .join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const completion = await chatCompletion(
      [
        {
          role: "system",
          content: [
            "You write short follow-up emails for a business whose AI assistant chatted with a website visitor.",
            "Rules:",
            "- Use ONLY facts from the business info. Never invent prices, availability, guarantees, outcomes or links.",
            "- Do not promise a response time or discount unless it is stated in the business info.",
            "- Keep it under 130 words, plain text, no markdown and no emojis.",
            "- Include one clear call to action: reply to the email or book a call.",
            "- Greet the visitor by first name.",
            '- Return ONLY JSON: {"subject": "...", "body": "..."}',
          ].join("\n"),
        },
        {
          role: "user",
          content: [
            `Follow-up email number ${input.stepIndex + 1} of ${steps.length}.`,
            `Preferred tone: ${input.campaign.tone || row.agent?.tone || "friendly"}.`,
            `Preferred language: ${row.agent?.language || "English"}.`,
            `Sign off as: ${input.campaign.fromName || business}.`,
            "",
            "BUSINESS INFO:",
            businessInfo,
            "",
            `VISITOR: ${row.lead.name} <${row.lead.email}>`,
            row.lead.message ? `Visitor message: ${row.lead.message}` : "",
            transcript ? `\nCHAT TRANSCRIPT (most recent):\n${transcript}` : "",
            prior.length
              ? `\nPrevious follow-up subjects (do not repeat them):\n${prior
                  .map((p) => `- ${p.subject}`)
                  .join("\n")}`
              : "",
          ].join("\n"),
        },
      ],
      { temperature: 0.5, maxTokens: 500 },
    );
    const parsed = parseDraftJson(completion.content);
    if (parsed) return { ...parsed, source: "ai" };
    return { ...fallback, source: "fallback" };
  } catch (err) {
    console.error("[lead-rescue] AI draft failed", err);
    return { ...fallback, source: "fallback" };
  }
}

/* ------------------------------------------------------------------ */
/* Delivery                                                            */
/* ------------------------------------------------------------------ */

type DeliveryResult = {
  delivered: boolean;
  provider: "gmail" | "resend" | "console";
  detail: string;
};

async function deliverEmail(input: {
  projectId: number;
  ownerId: string;
  to: string;
  subject: string;
  body: string;
  html?: string;
  replyTo?: string;
}): Promise<DeliveryResult> {
  if (isStaging()) {
    console.info(
      `[lead-rescue:staging-suppressed] to=${input.to} subject=${input.subject}`,
    );
    return {
      delivered: false,
      provider: "console",
      detail: "Staging environment: outbound email is suppressed.",
    };
  }
  const plan = await getProjectOwnerPlan(input.projectId);
  if (plan && hasPlanFeature(plan, "gmailSheets")) {
    const connection = await getConnection(input.ownerId);
    if (connection?.scope.includes("gmail.send")) {
      try {
        const token = await getAccessToken(input.ownerId);
        if (token) {
          await sendGmail({
            accessToken: token.accessToken,
            to: input.to,
            subject: input.subject,
            body: input.body,
            html: input.html,
            replyTo: input.replyTo,
          });
          return { delivered: true, provider: "gmail", detail: "Sent with Gmail." };
        }
      } catch (err) {
        console.error("[lead-rescue] gmail delivery failed, falling back", err);
      }
    }
  }

  const result = await sendEmail({
    to: input.to,
    subject: input.subject,
    body: input.body,
    html: input.html,
    replyTo: input.replyTo,
  });
  if (result.provider === "resend" && result.delivered) {
    return { delivered: true, provider: "resend", detail: result.detail };
  }
  return { delivered: false, provider: "console", detail: result.detail };
}

async function ownerReplyAddress(ownerId: string, leadEmail: string) {
  const rows = await db
    .select({ email: user.email })
    .from(user)
    .where(eq(user.id, ownerId))
    .limit(1);
  const accountEmail = rows[0]?.email?.trim() ?? "";
  if (accountEmail && accountEmail.toLowerCase() !== leadEmail.toLowerCase()) {
    return accountEmail;
  }
  const connection = await getConnection(ownerId);
  if (connection?.email && connection.email.toLowerCase() !== leadEmail.toLowerCase()) {
    return connection.email;
  }
  return "";
}

function addUnsubscribeFooter(body: string, business: string, enrollmentId: number) {
  return [
    body.trim(),
    "",
    "---",
    `You received this email because you contacted ${business}. If you'd rather not receive follow-ups, unsubscribe here: ${unsubscribeUrl(enrollmentId)}`,
  ].join("\n");
}

/* ------------------------------------------------------------------ */
/* Worker                                                              */
/* ------------------------------------------------------------------ */

export type ProcessOutcome =
  | "sent"
  | "simulated"
  | "deferred"
  | "failed"
  | "stopped"
  | "completed"
  | "skipped";

export type ProcessSummary = Record<ProcessOutcome, number> & { due: number };

function emptySummary(): ProcessSummary {
  return {
    due: 0,
    sent: 0,
    simulated: 0,
    deferred: 0,
    failed: 0,
    stopped: 0,
    completed: 0,
    skipped: 0,
  };
}

async function stopEnrollment(
  enrollment: EnrollmentRow,
  reason: string,
  detail?: string,
): Promise<ProcessOutcome> {
  await db
    .update(leadRescueEnrollments)
    .set({ status: "stopped", stopReason: reason, updatedAt: new Date() })
    .where(eq(leadRescueEnrollments.id, enrollment.id));
  await recordEvent({
    projectId: enrollment.projectId,
    leadId: enrollment.leadId,
    enrollmentId: enrollment.id,
    type: "stopped",
    detail: detail ?? reason,
  });
  return "stopped";
}

async function completeEnrollment(enrollment: EnrollmentRow): Promise<ProcessOutcome> {
  await db
    .update(leadRescueEnrollments)
    .set({ status: "completed", stopReason: "sequence_finished", updatedAt: new Date() })
    .where(eq(leadRescueEnrollments.id, enrollment.id));
  await recordEvent({
    projectId: enrollment.projectId,
    leadId: enrollment.leadId,
    enrollmentId: enrollment.id,
    type: "completed",
  });
  return "completed";
}

async function advanceEnrollment(input: {
  enrollment: EnrollmentRow;
  steps: RescueStep[];
  window: RescueWindow;
  maxEmails: number;
  currentIndex: number;
}): Promise<ProcessOutcome> {
  const { enrollment, steps, window, maxEmails, currentIndex } = input;
  const nextIndex = currentIndex + 1;
  if (nextIndex >= steps.length || nextIndex >= maxEmails) {
    return completeEnrollment(enrollment);
  }
  // Each delay is an interval after the previous email, not a fixed offset from
  // capture. This stops a delayed send from stacking the whole sequence at once.
  const gapHours = Math.max(1, steps[nextIndex].hours - steps[currentIndex].hours);
  const nextSendAt = nextSendAtForStep(new Date(), { ...steps[nextIndex], hours: gapHours }, window);
  await db
    .update(leadRescueEnrollments)
    .set({
      stepIndex: nextIndex,
      nextSendAt,
      lastSentAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(leadRescueEnrollments.id, enrollment.id));
  return "sent";
}

async function processEnrollment(
  enrollment: EnrollmentRow,
  now: Date,
): Promise<ProcessOutcome> {
  const campaign = await getCampaign(enrollment.projectId);
  if (!campaign) return stopEnrollment(enrollment, "campaign_missing");

  const steps = normalizeSteps(campaign.steps);
  const window = campaignWindow(campaign);

  // Turning autopilot off pauses delivery without losing the sequence, so it can
  // pick up again if the campaign is switched back on.
  if (!campaign.enabled) {
    await db
      .update(leadRescueEnrollments)
      .set({
        nextSendAt: adjustToSendWindow(new Date(now.getTime() + 24 * HOUR_MS), window),
        updatedAt: new Date(),
      })
      .where(eq(leadRescueEnrollments.id, enrollment.id));
    return "skipped";
  }

  const plan = await getProjectOwnerPlan(enrollment.projectId);
  if (!plan || !hasPlanFeature(plan, "leadRescue")) {
    return stopEnrollment(enrollment, "plan_inactive", "Plan no longer includes Lead Rescue.");
  }

  const rows = await db
    .select({ lead: leads, projectTitle: projects.title, agent: agents })
    .from(leads)
    .innerJoin(projects, eq(leads.projectId, projects.id))
    .leftJoin(agents, eq(leads.agentId, agents.id))
    .where(eq(leads.id, enrollment.leadId))
    .limit(1);
  const found = rows[0];
  if (!found) return stopEnrollment(enrollment, "lead_missing");
  const lead = found.lead;

  if (lead.status !== "new") {
    return stopEnrollment(enrollment, "status_changed", `Lead marked "${lead.status}".`);
  }
  if (await isSuppressed(enrollment.projectId, lead.email)) {
    return stopEnrollment(enrollment, "suppressed");
  }
  const booked = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.leadId, lead.id))
    .limit(1);
  if (booked[0]) return stopEnrollment(enrollment, "booked", "Lead already booked a call.");

  const stepIndex = enrollment.stepIndex;
  const maxEmails = Math.min(campaign.maxEmails, steps.length);
  if (stepIndex >= steps.length || stepIndex >= maxEmails) {
    return completeEnrollment(enrollment);
  }

  const existingRows = await db
    .select()
    .from(leadRescueMessages)
    .where(
      and(
        eq(leadRescueMessages.enrollmentId, enrollment.id),
        eq(leadRescueMessages.step, stepIndex),
      ),
    )
    .limit(1);
  const existing = existingRows[0] ?? null;

  if (existing && (existing.status === "sent" || existing.status === "simulated")) {
    return advanceEnrollment({
      enrollment,
      steps,
      window,
      maxEmails,
      currentIndex: stepIndex,
    });
  }
  if (existing && existing.status === "failed" && existing.attempts >= MAX_SEND_ATTEMPTS) {
    return stopEnrollment(enrollment, "delivery_failed", "Email delivery failed repeatedly.");
  }

  const dailyUsed = await countSentToday(enrollment.projectId, window.timezone, now);
  if (dailyUsed >= campaign.dailyLimit) {
    const deferredTo = adjustToSendWindow(new Date(now.getTime() + 24 * HOUR_MS), window);
    await db
      .update(leadRescueEnrollments)
      .set({ nextSendAt: deferredTo, updatedAt: new Date() })
      .where(eq(leadRescueEnrollments.id, enrollment.id));
    await recordEvent({
      projectId: enrollment.projectId,
      leadId: enrollment.leadId,
      enrollmentId: enrollment.id,
      type: "deferred",
      detail: `Daily limit of ${campaign.dailyLimit} reached. Deferred to ${deferredTo.toISOString()}.`,
    });
    return "deferred";
  }

  const ownerId = await getProjectOwnerId(enrollment.projectId);
  if (!ownerId) return stopEnrollment(enrollment, "owner_missing");

  let draft: DraftResult;
  try {
    draft = await draftRescueEmail({
      projectId: enrollment.projectId,
      leadId: enrollment.leadId,
      stepIndex,
      campaign: {
        steps,
        tone: campaign.tone,
        fromName: campaign.fromName,
      },
    });
  } catch (err) {
    console.error("[lead-rescue] draft failed", err);
    draft = {
      ...fallbackDraft({
        leadName: lead.name,
        business: found.agent?.businessName || found.projectTitle || "our team",
        agent: found.agent?.name || "AI assistant",
        stepIndex,
        fromName: campaign.fromName,
      }),
      source: "fallback",
    };
  }

  const body = addUnsubscribeFooter(
    draft.body,
    found.agent?.businessName || found.projectTitle || "our team",
    enrollment.id,
  );
  const attempts = (existing?.attempts ?? 0) + 1;

  let message: MessageRow;
  if (existing) {
    const [updated] = await db
      .update(leadRescueMessages)
      .set({
        subject: draft.subject,
        body,
        status: "pending",
        attempts,
        error: "",
        scheduledFor: now,
      })
      .where(eq(leadRescueMessages.id, existing.id))
      .returning();
    message = updated!;
  } else {
    const [created] = await db
      .insert(leadRescueMessages)
      .values({
        enrollmentId: enrollment.id,
        projectId: enrollment.projectId,
        leadId: enrollment.leadId,
        step: stepIndex,
        toEmail: lead.email,
        subject: draft.subject,
        body,
        status: "pending",
        attempts,
        scheduledFor: now,
      })
      .onConflictDoNothing({
        target: [leadRescueMessages.enrollmentId, leadRescueMessages.step],
      })
      .returning();
    if (!created) return "skipped";
    message = created;
  }

  try {
    const business = found.agent?.businessName || found.projectTitle || "our team";
    const inboundReply = replyToAddress(enrollment.id);
    const replyTarget = inboundReply || (await ownerReplyAddress(ownerId, lead.email));
    const rendered = renderLeadRescueEmail({
      subject: message.subject,
      body: draft.body,
      businessName: business,
      agentName: found.agent?.name || "",
      unsubscribeUrl: unsubscribeUrl(enrollment.id),
      replyTo: replyTarget,
      reason: `You received this email because you contacted ${business}.`,
    });

    const delivery = await deliverEmail({
      projectId: enrollment.projectId,
      ownerId,
      to: lead.email,
      subject: message.subject,
      body: message.body,
      html: rendered.html,
      replyTo: replyTarget || undefined,
    });

    if (delivery.delivered) {
      await db
        .update(leadRescueMessages)
        .set({
          status: "sent",
          provider: delivery.provider,
          sentAt: new Date(),
          error: "",
        })
        .where(eq(leadRescueMessages.id, message.id));
      await recordEvent({
        projectId: enrollment.projectId,
        leadId: enrollment.leadId,
        enrollmentId: enrollment.id,
        type: "sent",
        detail: `Step ${stepIndex + 1} sent via ${delivery.provider} (${draft.source} copy).`,
      });
      await advanceEnrollment({
        enrollment,
        steps,
        window,
        maxEmails,
        currentIndex: stepIndex,
      });
      return "sent";
    }

    await db
      .update(leadRescueMessages)
      .set({
        status: "simulated",
        provider: "console",
        sentAt: new Date(),
        error: delivery.detail,
      })
      .where(eq(leadRescueMessages.id, message.id));
    await recordEvent({
      projectId: enrollment.projectId,
      leadId: enrollment.leadId,
      enrollmentId: enrollment.id,
      type: "simulated",
      detail: "No email provider is connected, so this email was logged instead of sent.",
    });
    await advanceEnrollment({
      enrollment,
      steps,
      window,
      maxEmails,
      currentIndex: stepIndex,
    });
    return "simulated";
  } catch (err) {
    const detail = err instanceof Error ? err.message.slice(0, 400) : "Unknown delivery error.";
    await db
      .update(leadRescueMessages)
      .set({ status: "failed", error: detail })
      .where(eq(leadRescueMessages.id, message.id));

    if (attempts >= MAX_SEND_ATTEMPTS) {
      return stopEnrollment(enrollment, "delivery_failed", detail);
    }
    await db
      .update(leadRescueEnrollments)
      .set({ nextSendAt: new Date(now.getTime() + RETRY_DELAY_MS), updatedAt: new Date() })
      .where(eq(leadRescueEnrollments.id, enrollment.id));
    await recordEvent({
      projectId: enrollment.projectId,
      leadId: enrollment.leadId,
      enrollmentId: enrollment.id,
      type: "delivery_failed",
      detail,
    });
    return "failed";
  }
}

export async function runEnrollmentNow(enrollmentId: number): Promise<{
  ok: boolean;
  outcome?: ProcessOutcome;
  message?: string;
}> {
  const rows = await db
    .select()
    .from(leadRescueEnrollments)
    .where(eq(leadRescueEnrollments.id, enrollmentId))
    .limit(1);
  const enrollment = rows[0];
  if (!enrollment) return { ok: false, message: "Enrollment not found." };
  if (enrollment.status !== "active" && enrollment.status !== "paused") {
    return { ok: false, message: "This sequence has already finished." };
  }
  if (enrollment.status === "paused") {
    await db
      .update(leadRescueEnrollments)
      .set({ status: "active", updatedAt: new Date() })
      .where(eq(leadRescueEnrollments.id, enrollment.id));
  }
  const outcome = await processEnrollment(
    { ...enrollment, status: "active" },
    new Date(),
  );
  return { ok: true, outcome };
}

export async function processDueRescues(
  options: { now?: Date; limit?: number; projectId?: number } = {},
): Promise<ProcessSummary> {
  const now = options.now ?? new Date();
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  const summary = emptySummary();

  const conditions = [
    eq(leadRescueEnrollments.status, "active"),
    lte(leadRescueEnrollments.nextSendAt, now),
  ];
  if (options.projectId) {
    conditions.push(eq(leadRescueEnrollments.projectId, options.projectId));
  }

  const due = await db
    .select()
    .from(leadRescueEnrollments)
    .where(and(...conditions))
    .orderBy(asc(leadRescueEnrollments.nextSendAt))
    .limit(limit);

  summary.due = due.length;

  for (const enrollment of due) {
    const claimed = await db
      .update(leadRescueEnrollments)
      .set({ nextSendAt: new Date(now.getTime() + CLAIM_WINDOW_MS), updatedAt: new Date() })
      .where(
        and(
          eq(leadRescueEnrollments.id, enrollment.id),
          eq(leadRescueEnrollments.status, "active"),
          lte(leadRescueEnrollments.nextSendAt, now),
        ),
      )
      .returning({ id: leadRescueEnrollments.id });
    if (!claimed[0]) continue;

    try {
      const outcome = await processEnrollment(enrollment, now);
      summary[outcome] += 1;
    } catch (err) {
      console.error("[lead-rescue] process failed", err);
      summary.failed += 1;
      await db
        .update(leadRescueEnrollments)
        .set({ nextSendAt: new Date(now.getTime() + RETRY_DELAY_MS), updatedAt: new Date() })
        .where(eq(leadRescueEnrollments.id, enrollment.id));
    }
  }

  return summary;
}

/**
 * Enroll eligible leads that were captured before autopilot was switched on.
 * Bounded so enabling a campaign on a busy workspace stays fast; the regular
 * capture hook keeps enrolling new leads from then on.
 */
export async function backfillEnrollments(input: {
  projectId: number;
  days?: number;
  limit?: number;
}): Promise<{ considered: number; enrolled: number }> {
  const days = Math.min(Math.max(input.days ?? 30, 1), 365);
  const limit = Math.min(Math.max(input.limit ?? 100, 1), 250);
  const since = new Date(Date.now() - days * 24 * HOUR_MS);

  const rows = await db
    .select({ id: leads.id })
    .from(leads)
    .leftJoin(
      leadRescueEnrollments,
      eq(leadRescueEnrollments.leadId, leads.id),
    )
    .where(
      and(
        eq(leads.projectId, input.projectId),
        eq(leads.status, "new"),
        gte(leads.createdAt, since),
        sql`${leadRescueEnrollments.id} is null`,
      ),
    )
    .orderBy(desc(leads.createdAt))
    .limit(limit);

  let enrolled = 0;
  for (const row of rows) {
    const result = await maybeEnrollLead({ projectId: input.projectId, leadId: row.id });
    if (result.enrolled) enrolled += 1;
    if (result.reason === "limit" || result.reason === "plan") break;
  }
  return { considered: rows.length, enrolled };
}
