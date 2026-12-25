import { listPublishedPlans, listPublishedServices } from "@/lib/catalog";
import { ok } from "@/lib/api";

export async function GET() {
  const [services, plans] = await Promise.all([
    listPublishedServices(),
    listPublishedPlans(),
  ]);
  return ok({ services, plans });
}
