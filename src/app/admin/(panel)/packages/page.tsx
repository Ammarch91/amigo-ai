import { asc, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingPackages } from "@/lib/schema";
import { PageHeader } from "@/components/ui-blocks";
import { PackagesManager } from "@/components/admin/packages-manager";

export const metadata = { title: "Pricing management — Admin" };

export default async function AdminPackagesPage() {
  const packages = await db
    .select()
    .from(pricingPackages)
    .where(isNull(pricingPackages.serviceId))
    .orderBy(asc(pricingPackages.sortOrder), asc(pricingPackages.id));

  return (
    <div>
      <PageHeader
        title="Pricing management"
        description="Manage the three public plans shown on the homepage and pricing page. Recurring plans are manually invoiced via Payoneer — never auto-charged."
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
          featureLeadExport: p.featureLeadExport,
          featureCalendarBooking: p.featureCalendarBooking,
          featureGmailSheets: p.featureGmailSheets,
          featureWebhooks: p.featureWebhooks,
          featureWhiteLabel: p.featureWhiteLabel,
          featureCustomDomain: p.featureCustomDomain,
          featureAdvancedAnalytics: p.featureAdvancedAnalytics,
          deliveryDays: p.deliveryDays,
          isPublished: p.isPublished,
          isFeatured: p.isFeatured,
          sortOrder: p.sortOrder,
        }))}
      />
    </div>
  );
}
