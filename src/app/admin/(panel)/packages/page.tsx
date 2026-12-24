import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingPackages, services } from "@/lib/schema";
import { PageHeader } from "@/components/ui-blocks";
import { PackagesManager } from "@/components/admin/packages-manager";

export const metadata = { title: "Pricing packages — Admin" };

export default async function AdminPackagesPage() {
  const [packages, serviceRows] = await Promise.all([
    db.select().from(pricingPackages).orderBy(asc(pricingPackages.sortOrder), asc(pricingPackages.id)),
    db.select({ id: services.id, title: services.title }).from(services).orderBy(asc(services.title)),
  ]);

  return (
    <div>
      <PageHeader
        title="Pricing packages"
        description="Packages offered on the public pricing page. Recurring plans are manually invoiced — never auto-charged."
      />
      <PackagesManager
        services={serviceRows}
        packages={packages.map((p) => ({
          id: p.id,
          serviceId: p.serviceId,
          name: p.name,
          slug: p.slug,
          tagline: p.tagline,
          description: p.description,
          billingType: p.billingType,
          setupPriceCents: p.setupPriceCents,
          priceCents: p.priceCents,
          billingInterval: p.billingInterval,
          currency: p.currency,
          features: p.features,
          limitations: p.limitations,
          deliveryDays: p.deliveryDays,
          isPublished: p.isPublished,
          isFeatured: p.isFeatured,
          sortOrder: p.sortOrder,
        }))}
      />
    </div>
  );
}
