import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { services } from "@/lib/schema";
import { PageHeader } from "@/components/ui-blocks";
import { ServicesManager } from "@/components/admin/services-manager";

export const metadata = { title: "Services — Admin" };

export default async function AdminServicesPage() {
  const rows = await db.select().from(services).orderBy(asc(services.sortOrder), asc(services.id));

  return (
    <div>
      <PageHeader
        title="Services"
        description="Services shown on the public website and offered during ordering."
      />
      <ServicesManager
        services={rows.map((s) => ({
          id: s.id,
          slug: s.slug,
          title: s.title,
          shortDescription: s.shortDescription,
          description: s.description,
          icon: s.icon,
          imageUrl: s.imageUrl,
          deliveryInfo: s.deliveryInfo,
          allowCustomQuote: s.allowCustomQuote,
          isPublished: s.isPublished,
          sortOrder: s.sortOrder,
        }))}
      />
    </div>
  );
}
