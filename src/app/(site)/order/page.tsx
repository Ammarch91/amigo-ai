import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderForm } from "@/components/site/order-form";
import { listPublishedPlans, listPublishedServices } from "@/lib/catalog";
import type { BillingCycle } from "@/lib/pricing";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Start your order" };

export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; package?: string; billing?: string }>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const [services, plans] = await Promise.all([
    listPublishedServices(),
    listPublishedPlans(),
  ]);

  const service = services.find((s) => s.slug === params.service) ?? null;
  const plan = plans.find((p) => p.slug === params.package) ?? null;
  const billing: BillingCycle = params.billing === "yearly" ? "yearly" : "monthly";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <h1 className="sr-only">Start your order</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white/[0.03]" />}>
          <OrderForm
            services={services.map((s) => ({
              id: s.id,
              title: s.title,
              slug: s.slug,
              shortDescription: s.shortDescription,
            }))}
            plans={plans}
            defaultServiceId={service?.id ?? null}
            defaultPlanId={plan?.id ?? null}
            defaultBilling={billing}
            signedIn={Boolean(session?.user)}
          />
      </Suspense>
    </div>
  );
}
