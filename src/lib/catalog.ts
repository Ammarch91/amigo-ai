import { asc, eq, and, or, desc } from "drizzle-orm";
import { db } from "./db";
import { pricingPackages, services, user as users } from "./schema";

export async function listPublishedServices() {
  return db
    .select()
    .from(services)
    .where(eq(services.isPublished, true))
    .orderBy(asc(services.sortOrder), asc(services.id));
}

export async function listPublishedPackages(serviceId?: number) {
  const base = db
    .select({
      package: pricingPackages,
      serviceTitle: services.title,
    })
    .from(pricingPackages)
    .leftJoin(services, eq(pricingPackages.serviceId, services.id))
    .where(eq(pricingPackages.isPublished, true));

  const rows = serviceId
    ? await base.where(and(eq(pricingPackages.isPublished, true), eq(pricingPackages.serviceId, serviceId)))
    : await base;

  return rows.sort((a, b) => {
    if (a.serviceTitle !== b.serviceTitle) {
      return (a.serviceTitle ?? "").localeCompare(b.serviceTitle ?? "");
    }
    return a.package.sortOrder - b.package.sortOrder;
  });
}

export async function getServiceBySlug(slug: string) {
  const rows = await db.select().from(services).where(eq(services.slug, slug)).limit(1);
  return rows[0] ?? null;
}

export async function getPackagesForService(serviceId: number) {
  return db
    .select()
    .from(pricingPackages)
    .where(
      and(eq(pricingPackages.serviceId, serviceId), eq(pricingPackages.isPublished, true)),
    )
    .orderBy(asc(pricingPackages.sortOrder));
}

export async function getGlobalPackages() {
  return db
    .select()
    .from(pricingPackages)
    .where(and(eq(pricingPackages.serviceId, null as unknown as number), eq(pricingPackages.isPublished, true)))
    .orderBy(asc(pricingPackages.sortOrder));
}

export async function findUserByEmail(email: string) {
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0] ?? null;
}

export async function searchServices(term: string) {
  const like = `%${term}%`;
  return db
    .select()
    .from(services)
    .where(
      and(
        eq(services.isPublished, true),
        or(
          eq(services.title, term),
          eq(services.slug, term),
        ),
      ),
    )
    .limit(1);
}
