import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { listPublishedServices } from "@/lib/catalog";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = { title: "Services" };

export default async function ServicesPage() {
  const services = await listPublishedServices();

  return (
    <div>
      <PageHero
        eyebrow="What we deliver"
        icon={Layers}
        title="AI automation built around"
        highlight="your business"
        description="From AI chatbots to workflow automation and CRM integrations, every engagement is scoped with you, delivered by our team and supported after launch."
        primary={{ href: "/request-quote", label: "Request a quotation" }}
        secondary={{ href: "/pricing", label: "See pricing" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Pick the service you need
          </h2>
          <p className="mt-3 text-zinc-400">
            We scope, quote and deliver it — you track the whole build from your
            dashboard.
          </p>
        </div>

        <div className="mt-12 space-y-4">
          {services.map((service) => (
            <Link
              key={service.id}
              href={`/services/${service.slug}`}
              className="brand-card group flex flex-col gap-4 p-6 transition hover:border-violet-500/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <h3 className="text-lg font-semibold text-white">{service.title}</h3>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-zinc-400">
                  {service.shortDescription}
                </p>
                {service.deliveryInfo && (
                  <p className="mt-2 text-xs text-zinc-500">{service.deliveryInfo}</p>
                )}
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-violet-300">
                View service <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
