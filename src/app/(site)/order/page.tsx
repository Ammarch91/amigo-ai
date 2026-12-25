import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderForm } from "@/components/site/order-form";
import { listPublishedPlans, listPublishedServices } from "@/lib/catalog";
import type { BillingCycle } from "@/lib/pricing";

export const metadata: Metadata = { title: "Order a plan" };

export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; package?: string; billing?: string }>;
}) {
  const params = await searchParams;
  const [services, plans] = await Promise.all([
    listPublishedServices(),
    listPublishedPlans(),
  ]);

  const service = services.find((s) => s.slug === params.service) ?? null;
  const plan = plans.find((p) => p.slug === params.package) ?? null;
  const billing: BillingCycle = params.billing === "yearly" ? "yearly" : "monthly";

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-bold tracking-tight text-white">Choose your plan</h1>
        <p className="mt-4 text-zinc-400">
          Pick a complete package and monthly or yearly billing, tell us about your
          business, and we will confirm the scope before requesting payment.
        </p>
      </div>

      <div className="mt-10">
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
          />
        </Suspense>
      </div>
    </div>
  );
}
