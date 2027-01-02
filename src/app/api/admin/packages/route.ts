import { z } from "zod";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingPackages } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";

const planSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and hyphens."),
  tagline: z.string().trim().max(200).default(""),
  description: z.string().trim().max(4000).default(""),
  setupPriceCents: z.number().int().min(0).default(0),
  monthlyPriceCents: z.number().int().min(0).default(0),
  yearlyPriceCents: z.number().int().min(0).default(0),
  currency: z.string().length(3).default("USD"),
  features: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  limitations: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  maxAssistants: z.number().int().min(0).nullable().optional(),
  monthlyConversations: z.number().int().min(0).nullable().optional(),
  maxWebhooks: z.number().int().min(0).nullable().optional(),
  featureLeadExport: z.boolean().optional(),
  featureCalendarBooking: z.boolean().optional(),
  featureGmailSheets: z.boolean().optional(),
  featureWebhooks: z.boolean().optional(),
  featureWhiteLabel: z.boolean().optional(),
  featureCustomDomain: z.boolean().optional(),
  featureAdvancedAnalytics: z.boolean().optional(),
  featureAccountManager: z.boolean().optional(),
  featureWorkflows: z.boolean().optional(),
  featureWorkflowLlm: z.boolean().optional(),
  featureLeadRescue: z.boolean().optional(),
  leadRescueMaxLeads: z.number().int().min(0).nullable().optional(),
  maxWorkflows: z.number().int().min(0).nullable().optional(),
  maxWorkflowNodes: z.number().int().min(0).nullable().optional(),
  monthlyWorkflowRuns: z.number().int().min(0).nullable().optional(),
  analyticsWindowDays: z.number().int().min(0).max(3650).nullable().optional(),
  monthlyReportEmails: z.number().int().min(0).nullable().optional(),
  maxCustomDomains: z.number().int().min(0).nullable().optional(),
  deliveryDays: z.number().int().min(1).max(365).nullable().optional(),
  isPublished: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
});

export async function GET() {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  const rows = await db
    .select()
    .from(pricingPackages)
    .where(isNull(pricingPackages.serviceId))
    .orderBy(asc(pricingPackages.sortOrder), asc(pricingPackages.id));
  return ok(rows);
}

export async function POST(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const parsed = planSchema.safeParse(await req.json());
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid plan.", 422);
    const data = parsed.data;
    const [row] = await db
      .insert(pricingPackages)
      .values({
        ...data,
        serviceId: null,
        billingType: "recurring",
        priceCents: data.monthlyPriceCents,
        billingInterval: "month",
        maxAssistants: data.maxAssistants ?? null,
        monthlyConversations: data.monthlyConversations ?? null,
        maxWebhooks: data.maxWebhooks ?? null,
        featureLeadExport: data.featureLeadExport ?? false,
        featureCalendarBooking: data.featureCalendarBooking ?? false,
        featureGmailSheets: data.featureGmailSheets ?? false,
        featureWebhooks: data.featureWebhooks ?? false,
        featureWhiteLabel: data.featureWhiteLabel ?? false,
        featureCustomDomain: data.featureCustomDomain ?? false,
        featureAdvancedAnalytics: data.featureAdvancedAnalytics ?? false,
        featureAccountManager: data.featureAccountManager ?? false,
        featureWorkflows: data.featureWorkflows ?? false,
        featureWorkflowLlm: data.featureWorkflowLlm ?? false,
        featureLeadRescue: data.featureLeadRescue ?? false,
        leadRescueMaxLeads: data.leadRescueMaxLeads ?? null,
        maxWorkflows: data.maxWorkflows ?? null,
        maxWorkflowNodes: data.maxWorkflowNodes ?? null,
        monthlyWorkflowRuns: data.monthlyWorkflowRuns ?? null,
        analyticsWindowDays: data.analyticsWindowDays ?? null,
        monthlyReportEmails: data.monthlyReportEmails ?? null,
        maxCustomDomains: data.maxCustomDomains ?? null,
      })
      .returning();
    await logAdminAction(auth.session.user.id, "package.create", "package", row!.id, { name: row!.name });
    return ok(row);
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const body = await req.json();
    const id = z.number().int().positive().parse(body.id);
    const parsed = planSchema.partial().safeParse(body);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid plan.", 422);

    const exists = await db
      .select()
      .from(pricingPackages)
      .where(and(eq(pricingPackages.id, id), isNull(pricingPackages.serviceId)))
      .limit(1);
    if (!exists[0]) return fail("Plan not found.", 404);

    const data = parsed.data;
    const monthly = data.monthlyPriceCents ?? exists[0].monthlyPriceCents;
    const yearly = data.yearlyPriceCents ?? exists[0].yearlyPriceCents;
    const [row] = await db
      .update(pricingPackages)
      .set({
        ...data,
        serviceId: null,
        billingType: "recurring",
        priceCents: monthly,
        monthlyPriceCents: monthly,
        yearlyPriceCents: yearly,
        billingInterval: "month",
        updatedAt: new Date(),
      })
      .where(eq(pricingPackages.id, id))
      .returning();
    await logAdminAction(auth.session.user.id, "package.update", "package", id);
    return ok(row);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!Number.isFinite(id) || id <= 0) return fail("Invalid plan id.", 400);
    const [row] = await db
      .update(pricingPackages)
      .set({ isPublished: false, updatedAt: new Date() })
      .where(and(eq(pricingPackages.id, id), isNull(pricingPackages.serviceId)))
      .returning();
    if (!row) return fail("Plan not found.", 404);
    await logAdminAction(auth.session.user.id, "package.archive", "package", id);
    return ok({ archived: true });
  } catch (err) {
    return handleError(err);
  }
}
