import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "./db";
import {
  agents,
  auditLogs,
  conversations,
  notifications,
  pricingPackages,
  projectWebhooks,
  projects,
  projectWorkflows,
  subscriptions,
  user as users,
  workflowRuns,
} from "./schema";
import { sendEmail } from "./email";
import { appUrl } from "./app-url";

export type SubscriptionRow = typeof subscriptions.$inferSelect;
export type PackageRow = typeof pricingPackages.$inferSelect;

export type PlanLimitKey =
  | "maxAssistants"
  | "monthlyConversations"
  | "maxWebhooks"
  | "leadRescueMaxLeads"
  | "maxWorkflows"
  | "maxWorkflowNodes"
  | "monthlyWorkflowRuns"
  | "analyticsWindowDays"
  | "monthlyReportEmails"
  | "maxCustomDomains";
export type PlanFeatureKey =
  | "leadExport"
  | "calendarBooking"
  | "gmailSheets"
  | "webhooks"
  | "whiteLabel"
  | "customDomain"
  | "advancedAnalytics"
  | "accountManager"
  | "workflows"
  | "workflowLlm"
  | "leadRescue";

export type PlanLimits = Record<PlanLimitKey, number | null>;
export type PlanFeatures = Record<PlanFeatureKey, boolean>;

export type PlanAccessStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "cancelled"
  | "expired"
  | "none";

export type UserPlan = {
  status: PlanAccessStatus;
  hasAccess: boolean;
  subscription: SubscriptionRow | null;
  packageRow: PackageRow | null;
  planName: string;
  planSlug: string | null;
  limits: PlanLimits;
  features: PlanFeatures;
  grandfather: boolean;
  cancelledAt: Date | null;
  accessEndsAt: string | null;
};

export const NO_ACCESS_LIMITS: PlanLimits = {
  maxAssistants: 0,
  monthlyConversations: 0,
  maxWebhooks: 0,
  leadRescueMaxLeads: 0,
  maxWorkflows: 0,
  maxWorkflowNodes: 0,
  monthlyWorkflowRuns: 0,
  analyticsWindowDays: 0,
  monthlyReportEmails: 0,
  maxCustomDomains: 0,
};

export const NO_ACCESS_FEATURES: PlanFeatures = {
  leadExport: false,
  calendarBooking: false,
  gmailSheets: false,
  webhooks: false,
  whiteLabel: false,
  customDomain: false,
  advancedAnalytics: false,
  accountManager: false,
  workflows: false,
  workflowLlm: false,
  leadRescue: false,
};

export const ALL_FEATURES: PlanFeatures = {
  leadExport: true,
  calendarBooking: true,
  gmailSheets: true,
  webhooks: true,
  whiteLabel: true,
  customDomain: true,
  advancedAnalytics: true,
  accountManager: true,
  workflows: true,
  workflowLlm: true,
  leadRescue: true,
};

export const UNLIMITED_LIMITS: PlanLimits = {
  maxAssistants: null,
  monthlyConversations: null,
  maxWebhooks: null,
  leadRescueMaxLeads: null,
  maxWorkflows: null,
  maxWorkflowNodes: null,
  monthlyWorkflowRuns: null,
  analyticsWindowDays: null,
  monthlyReportEmails: null,
  maxCustomDomains: null,
};

function utcDateString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function startOfUtcMonth(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function addBillingPeriod(date: Date, interval: string) {
  const next = new Date(date);
  if (interval === "year") next.setUTCFullYear(next.getUTCFullYear() + 1);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  return next;
}

export function planPriceForInterval(pkg: PackageRow, interval: string) {
  if (interval === "year") {
    return pkg.yearlyPriceCents > 0 ? pkg.yearlyPriceCents : pkg.monthlyPriceCents * 12;
  }
  return pkg.monthlyPriceCents > 0 ? pkg.monthlyPriceCents : pkg.priceCents;
}

export function resolveLimitsFromPackage(pkg: PackageRow | null): {
  limits: PlanLimits;
  features: PlanFeatures;
  grandfather: boolean;
} {
  // Active subscribers on legacy service-linked plans keep full access so
  // existing customers are never broken by the plan-based access model.
  if (!pkg || pkg.serviceId !== null) {
    return { limits: { ...UNLIMITED_LIMITS }, features: { ...ALL_FEATURES }, grandfather: true };
  }
  return {
    limits: {
      maxAssistants: pkg.maxAssistants,
      monthlyConversations: pkg.monthlyConversations,
      maxWebhooks: pkg.maxWebhooks,
      leadRescueMaxLeads: pkg.leadRescueMaxLeads,
      maxWorkflows: pkg.maxWorkflows,
      maxWorkflowNodes: pkg.maxWorkflowNodes,
      monthlyWorkflowRuns: pkg.monthlyWorkflowRuns,
      analyticsWindowDays: pkg.analyticsWindowDays,
      monthlyReportEmails: pkg.monthlyReportEmails,
      maxCustomDomains: pkg.maxCustomDomains,
    },
    features: {
      leadExport: pkg.featureLeadExport,
      calendarBooking: pkg.featureCalendarBooking,
      gmailSheets: pkg.featureGmailSheets,
      webhooks: pkg.featureWebhooks,
      whiteLabel: pkg.featureWhiteLabel,
      customDomain: pkg.featureCustomDomain,
      advancedAnalytics: pkg.featureAdvancedAnalytics,
      accountManager: pkg.featureAccountManager,
      workflows: pkg.featureWorkflows,
      workflowLlm: pkg.featureWorkflowLlm,
      leadRescue: pkg.featureLeadRescue,
    },
    grandfather: false,
  };
}

export async function getUserPlan(userId: string): Promise<UserPlan> {
  const rows = await db
    .select({ subscription: subscriptions, packageRow: pricingPackages })
    .from(subscriptions)
    .leftJoin(pricingPackages, eq(subscriptions.packageId, pricingPackages.id))
    .where(eq(subscriptions.userId, userId))
    .orderBy(desc(subscriptions.createdAt), desc(subscriptions.id));

  const today = utcDateString();

  const active =
    rows.find((row) => {
      const sub = row.subscription;
      if (sub.status === "active") return true;
      if (sub.status === "trialing") {
        // A trial only grants access until its end date. Once it lapses the
        // customer keeps their history but loses access until they pay.
        return !sub.accessEndsAt || sub.accessEndsAt >= today;
      }
      return false;
    }) ??
    rows.find(
      (row) =>
        row.subscription.status === "cancelled" &&
        Boolean(row.subscription.accessEndsAt) &&
        row.subscription.accessEndsAt! >= today,
    ) ??
    null;

  if (active) {
    const { limits, features, grandfather } = resolveLimitsFromPackage(active.packageRow ?? null);
    return {
      status: active.subscription.status as PlanAccessStatus,
      hasAccess: true,
      subscription: active.subscription,
      packageRow: active.packageRow ?? null,
      planName: active.packageRow?.name ?? (grandfather ? "Legacy plan" : "Active plan"),
      planSlug: active.packageRow?.slug ?? null,
      limits,
      features,
      grandfather,
      cancelledAt: active.subscription.cancelledAt ?? null,
      accessEndsAt: active.subscription.accessEndsAt ?? null,
    };
  }

  const latest = rows[0] ?? null;
  return {
    status: (latest?.subscription.status as PlanAccessStatus | undefined) ?? "none",
    hasAccess: false,
    subscription: latest?.subscription ?? null,
    packageRow: latest?.packageRow ?? null,
    planName: latest ? (latest.packageRow?.name ?? "No active plan") : "No active plan",
    planSlug: latest?.packageRow?.slug ?? null,
    limits: { ...NO_ACCESS_LIMITS },
    features: { ...NO_ACCESS_FEATURES },
    grandfather: false,
    cancelledAt: latest?.subscription.cancelledAt ?? null,
    accessEndsAt: latest?.subscription.accessEndsAt ?? null,
  };
}

export function hasPlanFeature(plan: UserPlan, feature: PlanFeatureKey) {
  return plan.hasAccess && plan.features[feature];
}

export function describeLimit(value: number | null) {
  return value === null ? "Unlimited" : String(value);
}

export async function getMonthlyConversationCount(userId: string, now = new Date()) {
  const since = startOfUtcMonth(now);
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(conversations)
    .innerJoin(projects, eq(conversations.projectId, projects.id))
    .where(and(eq(projects.customerId, userId), gte(conversations.createdAt, since)));
  return Number(row?.count ?? 0);
}

export async function getAssistantCount(userId: string) {
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(agents)
    .innerJoin(projects, eq(agents.projectId, projects.id))
    .where(and(eq(projects.customerId, userId), eq(agents.status, "ready")));
  return Number(row?.count ?? 0);
}

export async function getWebhookCountForUser(userId: string) {
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(projectWebhooks)
    .innerJoin(projects, eq(projectWebhooks.projectId, projects.id))
    .where(eq(projects.customerId, userId));
  return Number(row?.count ?? 0);
}

export async function getWorkflowCountForUser(userId: string) {
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(projectWorkflows)
    .innerJoin(projects, eq(projectWorkflows.projectId, projects.id))
    .where(eq(projects.customerId, userId));
  return Number(row?.count ?? 0);
}

export async function getMonthlyWorkflowRunCount(userId: string, now = new Date()) {
  const since = startOfUtcMonth(now);
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(workflowRuns)
    .innerJoin(projectWorkflows, eq(workflowRuns.workflowId, projectWorkflows.id))
    .innerJoin(projects, eq(projectWorkflows.projectId, projects.id))
    .where(and(eq(projects.customerId, userId), gte(workflowRuns.createdAt, since)));
  return Number(row?.count ?? 0);
}

export async function getMonthlyReportEmailCount(userId: string, now = new Date()) {
  const since = startOfUtcMonth(now);
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.actorId, userId),
        eq(auditLogs.action, "analytics.report_email"),
        gte(auditLogs.createdAt, since),
      ),
    );
  return Number(row?.count ?? 0);
}

export function workflowNodeLimitMessage(plan: UserPlan, nodeCount: number) {
  const limit = plan.limits.maxWorkflowNodes;
  if (limit === null || nodeCount <= limit) return null;
  return `Your ${plan.planName} plan allows up to ${limit} node${limit === 1 ? "" : "s"} per workflow. Upgrade to Scale for larger workflows.`;
}

export function workflowRunLimitMessage(plan: UserPlan, used: number) {
  const limit = plan.limits.monthlyWorkflowRuns;
  if (limit === null || used < limit) return null;
  return `Your ${plan.planName} plan includes ${limit.toLocaleString()} workflow run${limit === 1 ? "" : "s"} per month. Upgrade to Scale for unlimited runs.`;
}

export function workflowLlmLimitMessage(plan: UserPlan) {
  if (hasPlanFeature(plan, "workflowLlm")) return null;
  return "AI processor nodes are available on the Scale plan. Upgrade to unlock LLM steps.";
}

export async function getProjectOwnerId(projectId: number) {
  const rows = await db
    .select({ customerId: projects.customerId })
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  return rows[0]?.customerId ?? null;
}

export async function getProjectOwnerPlan(projectId: number) {
  const ownerId = await getProjectOwnerId(projectId);
  if (!ownerId) return null;
  return getUserPlan(ownerId);
}

async function conversationExists(projectId: number, sessionId: string) {
  const rows = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(
      and(eq(conversations.projectId, projectId), eq(conversations.sessionId, sessionId)),
    )
    .limit(1);
  return Boolean(rows[0]);
}

const USAGE_WARNING_RATIO = 0.8;

/**
 * Warn the workspace owner once per month when their conversation quota is
 * nearly used up or exhausted. Dedupe is based on notification type + month so
 * a busy workspace never gets spammed on every incoming chat message.
 */
export async function maybeNotifyUsage(
  ownerId: string,
  used: number,
  limit: number | null,
) {
  if (limit === null || limit <= 0) return;
  const ratio = used / limit;
  if (ratio < USAGE_WARNING_RATIO) return;

  const reached = used >= limit;
  const type = reached ? "usage_limit_reached" : "usage_warning";
  const since = startOfUtcMonth();

  const existing = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, ownerId),
        eq(notifications.audience, "customer"),
        eq(notifications.type, type),
        gte(notifications.createdAt, since),
      ),
    )
    .limit(1);
  if (existing[0]) return;

  const percent = Math.min(100, Math.round(ratio * 100));
  const title = reached
    ? "Conversation limit reached"
    : `${percent}% of your monthly conversations used`;
  const body = reached
    ? `You've used all ${limit.toLocaleString()} conversations included this month. New chats are paused until next month or until you upgrade. Existing conversations keep working.`
    : `You've used ${used.toLocaleString()} of ${limit.toLocaleString()} conversations this month (${percent}%). Upgrade your plan to avoid your assistant pausing when the limit is reached.`;

  await db.insert(notifications).values({
    userId: ownerId,
    audience: "customer",
    type,
    title,
    body,
    link: "/dashboard/plan",
  });

  try {
    const owner = await db
      .select({ email: users.email, name: users.name })
      .from(users)
      .where(eq(users.id, ownerId))
      .limit(1);
    const email = owner[0]?.email;
    if (email) {
      await sendEmail({
        to: email,
        subject: reached
          ? "Your AI assistant has paused — conversation limit reached"
          : `${percent}% of your monthly conversations used`,
        body: [
          `Hi ${owner[0]?.name?.split(" ")[0] || "there"},`,
          "",
          body,
          "",
          `Review usage and upgrade: ${appUrl("/dashboard/plan")}`,
        ].join("\n"),
      });
    }
  } catch (err) {
    console.error("[plans] usage alert email failed", err);
  }
}

export async function checkConversationAccess(
  projectId: number,
  sessionId?: string | null,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const plan = await getProjectOwnerPlan(projectId);
  if (!plan) return { ok: false, message: "This chat isn't available right now." };
  if (!plan.hasAccess) {
    return {
      ok: false,
      message: "This chat is temporarily unavailable. Please contact the business directly.",
    };
  }
  const limit = plan.limits.monthlyConversations;
  if (limit === null) return { ok: true };
  const ownerId = await getProjectOwnerId(projectId);
  if (!ownerId) return { ok: false, message: "This chat isn't available right now." };
  const used = await getMonthlyConversationCount(ownerId);
  try {
    await maybeNotifyUsage(ownerId, used, limit);
  } catch (err) {
    console.error("[plans] usage alert failed", err);
  }
  if (used < limit) return { ok: true };
  if (sessionId && (await conversationExists(projectId, sessionId))) return { ok: true };
  return {
    ok: false,
    message:
      "This assistant has reached its monthly conversation limit. Please try again next month or contact the business directly.",
  };
}

export async function checkAssistantPublish(userId: string, projectId: number) {
  const plan = await getUserPlan(userId);
  if (!plan.hasAccess) {
    return {
      ok: false as const,
      message: "Choose a plan before publishing an assistant.",
      plan,
    };
  }
  const limit = plan.limits.maxAssistants;
  if (limit === null) return { ok: true as const, plan, used: await getAssistantCount(userId) };

  const [existing] = await db
    .select({ status: agents.status })
    .from(agents)
    .where(eq(agents.projectId, projectId))
    .limit(1);
  const alreadyCounted = existing?.status === "ready";
  const used = await getAssistantCount(userId);
  const after = used + (alreadyCounted ? 0 : 1);
  if (after > limit) {
    const allowance =
      limit === 0
        ? "Your current plan doesn't include publishing assistants."
        : `Your ${plan.planName} plan includes ${limit} published assistant${limit === 1 ? "" : "s"}.`;
    return {
      ok: false as const,
      message: `${allowance} Upgrade your plan to publish more.`,
      plan,
    };
  }
  return { ok: true as const, plan, used };
}

export function planFeatureLabel(feature: PlanFeatureKey) {
  switch (feature) {
    case "leadExport":
      return "Lead export";
    case "calendarBooking":
      return "Calendar booking";
    case "gmailSheets":
      return "Gmail and Google Sheets";
    case "webhooks":
      return "Webhooks";
    case "whiteLabel":
      return "White-label branding";
    case "customDomain":
      return "Custom domain";
    case "advancedAnalytics":
      return "Advanced analytics and monthly reporting";
    case "accountManager":
      return "Dedicated account manager";
    case "workflows":
      return "Visual workflow builder";
    case "workflowLlm":
      return "AI workflow steps";
    case "leadRescue":
      return "Lead Rescue autopilot";
  }
}
