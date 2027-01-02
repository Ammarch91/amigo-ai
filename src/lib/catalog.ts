import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "./db";
import { pricingPackages, services } from "./schema";
import type { PublicPricingPlan } from "./pricing";

export async function listPublishedServices() {
  return db
    .select()
    .from(services)
    .where(eq(services.isPublished, true))
    .orderBy(asc(services.sortOrder), asc(services.id));
}

export async function listPublishedPlans(): Promise<PublicPricingPlan[]> {
  const rows = await db
    .select()
    .from(pricingPackages)
    .where(
      and(eq(pricingPackages.isPublished, true), isNull(pricingPackages.serviceId)),
    )
    .orderBy(asc(pricingPackages.sortOrder), asc(pricingPackages.id))
    .limit(3);

  return rows.map((pkg) => {
    const monthly = pkg.monthlyPriceCents > 0 ? pkg.monthlyPriceCents : pkg.priceCents;
    const yearly = pkg.yearlyPriceCents > 0 ? pkg.yearlyPriceCents : monthly * 12;
    return {
      id: pkg.id,
      slug: pkg.slug,
      name: pkg.name,
      description: pkg.description || pkg.tagline,
      monthlyPriceCents: monthly,
      yearlyPriceCents: yearly,
      priceCents: pkg.priceCents > 0 ? pkg.priceCents : monthly,
      setupPriceCents: pkg.setupPriceCents,
      currency: pkg.currency,
      features: pkg.features,
      featureFlags: {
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
      leadRescueMaxLeads: pkg.leadRescueMaxLeads,
      deliveryDays: pkg.deliveryDays,
      isFeatured: pkg.isFeatured,
      maxAssistants: pkg.maxAssistants,
      monthlyConversations: pkg.monthlyConversations,
      maxWebhooks: pkg.maxWebhooks,
      maxWorkflows: pkg.maxWorkflows,
      maxWorkflowNodes: pkg.maxWorkflowNodes,
      monthlyWorkflowRuns: pkg.monthlyWorkflowRuns,
      analyticsWindowDays: pkg.analyticsWindowDays,
      monthlyReportEmails: pkg.monthlyReportEmails,
      maxCustomDomains: pkg.maxCustomDomains,
    };
  });
}

export async function getServiceBySlug(slug: string) {
  const rows = await db.select().from(services).where(eq(services.slug, slug)).limit(1);
  return rows[0] ?? null;
}
