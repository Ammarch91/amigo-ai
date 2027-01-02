import { asc, isNull } from "drizzle-orm";
import { CircleDollarSign } from "lucide-react";
import { db } from "@/lib/db";
import { pricingPackages } from "@/lib/schema";
import { PageHeader } from "@/components/ui-blocks";
import { PackagesManager } from "@/components/admin/packages-manager";

export const metadata = { title: "Plans & pricing — Admin" };

export default async function AdminPackagesPage() {
  const packages = await db
    .select()
    .from(pricingPackages)
    .where(isNull(pricingPackages.serviceId))
    .orderBy(asc(pricingPackages.sortOrder), asc(pricingPackages.id));

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Plans & pricing"
        icon={<CircleDollarSign className="h-5 w-5" aria-hidden="true" />}
        description="Manage the three public plans shown on the homepage and pricing page. Recurring plans bill automatically through Stripe after the free trial."
      />
      <PackagesManager
        packages={packages.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          tagline: p.tagline,
          description: p.description,
          setupPriceCents: p.setupPriceCents,
          monthlyPriceCents:
            p.monthlyPriceCents > 0 ? p.monthlyPriceCents : p.priceCents,
          yearlyPriceCents: p.yearlyPriceCents,
          currency: p.currency,
          features: p.features,
          maxAssistants: p.maxAssistants,
          monthlyConversations: p.monthlyConversations,
          maxWebhooks: p.maxWebhooks,
          maxWorkflows: p.maxWorkflows,
          maxWorkflowNodes: p.maxWorkflowNodes,
          monthlyWorkflowRuns: p.monthlyWorkflowRuns,
          analyticsWindowDays: p.analyticsWindowDays,
          monthlyReportEmails: p.monthlyReportEmails,
          maxCustomDomains: p.maxCustomDomains,
          featureLeadExport: p.featureLeadExport,
          featureCalendarBooking: p.featureCalendarBooking,
          featureGmailSheets: p.featureGmailSheets,
          featureWebhooks: p.featureWebhooks,
          featureWhiteLabel: p.featureWhiteLabel,
          featureCustomDomain: p.featureCustomDomain,
          featureAdvancedAnalytics: p.featureAdvancedAnalytics,
          featureAccountManager: p.featureAccountManager,
          featureWorkflows: p.featureWorkflows,
          featureWorkflowLlm: p.featureWorkflowLlm,
          featureLeadRescue: p.featureLeadRescue,
          leadRescueMaxLeads: p.leadRescueMaxLeads,
          deliveryDays: p.deliveryDays,
          isPublished: p.isPublished,
          isFeatured: p.isFeatured,
          sortOrder: p.sortOrder,
        }))}
      />
    </div>
  );
}
