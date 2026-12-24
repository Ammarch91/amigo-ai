import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderForm } from "@/components/site/order-form";
import { listPublishedPackages, listPublishedServices } from "@/lib/catalog";

export const metadata: Metadata = { title: "Order a service" };

export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; package?: string }>;
}) {
  const params = await searchParams;
  const services = await listPublishedServices();
  const packages = await listPublishedPackages();

  const service = services.find((s) => s.slug === params.service) ?? null;
  const pkg = packages.find((p) => p.package.slug === params.package)?.package ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-bold tracking-tight text-white">Order a service</h1>
        <p className="mt-4 text-zinc-400">
          Choose what you need, tell us about your business, and we will confirm
          the scope and price before requesting payment.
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
            packages={packages.map((row) => ({
              id: row.package.id,
              name: row.package.name,
              slug: row.package.slug,
              tagline: row.package.tagline,
              billingType: row.package.billingType,
              setupPriceCents: row.package.setupPriceCents,
              priceCents: row.package.priceCents,
              billingInterval: row.package.billingInterval,
              currency: row.package.currency,
              features: row.package.features,
              limitations: row.package.limitations,
              serviceId: row.package.serviceId,
              serviceTitle: row.serviceTitle,
            }))}
            defaultServiceId={service?.id ?? null}
            defaultPackageId={pkg?.id ?? null}
            defaultPaymentType={
              pkg?.billingType === "recurring"
                ? "recurring"
                : pkg?.billingType === "custom_quote"
                  ? "custom_quote"
                  : "one_time"
            }
          />
        </Suspense>
      </div>
    </div>
  );
}
