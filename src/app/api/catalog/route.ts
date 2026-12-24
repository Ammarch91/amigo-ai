import { listPublishedPackages, listPublishedServices } from "@/lib/catalog";
import { fail, ok } from "@/lib/api";

export async function GET() {
  const [services, packages] = await Promise.all([
    listPublishedServices(),
    listPublishedPackages(),
  ]);
  return ok({
    services,
    packages: packages.map((row) => ({ ...row.package, serviceTitle: row.serviceTitle })),
  });
}
