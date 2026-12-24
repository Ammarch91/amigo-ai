import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, Minus } from "lucide-react";
import { getPackagesForService, getServiceBySlug } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  return { title: service?.title ?? "Service" };
}

export default async function ServiceDetailPage({ params }: Props) {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  if (!service || !service.isPublished) notFound();

  const packages = await getPackagesForService(service.id);

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="text-4xl font-bold tracking-tight text-white">{service.title}</h1>
        <p className="mt-4 text-lg leading-relaxed text-zinc-400">
          {service.shortDescription}
        </p>
        {service.deliveryInfo && (
          <p className="mt-3 text-sm text-zinc-500">{service.deliveryInfo}</p>
        )}
      </div>

      {service.description && (
        <div className="brand-card mt-10 max-w-3xl p-7">
          <h2 className="text-lg font-semibold text-white">What you get</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-zinc-400">
            {service.description}
          </p>
        </div>
      )}

      {packages.length > 0 && (
        <section className="mt-14">
          <h2 className="text-2xl font-bold tracking-tight text-white">Pricing</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className={`brand-card p-6 ${pkg.isFeatured ? "border-violet-500/50" : ""}`}
              >
                <h3 className="text-lg font-semibold text-white">{pkg.name}</h3>
                <p className="mt-1 text-sm text-zinc-400">{pkg.tagline}</p>
                <div className="mt-5 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-white">
                    {formatMoney(pkg.priceCents, pkg.currency)}
                  </span>
                  <span className="text-sm text-zinc-400">
                    {pkg.billingType === "recurring"
                      ? `/${pkg.billingInterval ?? "month"}`
                      : "one-time"}
                  </span>
                </div>
                {pkg.setupPriceCents > 0 && (
                  <p className="mt-1 text-sm text-zinc-500">
                    Plus {formatMoney(pkg.setupPriceCents, pkg.currency)} setup
                  </p>
                )}

                {pkg.features.length > 0 && (
                  <ul className="mt-5 space-y-2 text-sm text-zinc-300">
                    {pkg.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {pkg.limitations.length > 0 && (
                  <ul className="mt-4 space-y-2 text-sm text-zinc-500">
                    {pkg.limitations.map((limitation) => (
                      <li key={limitation} className="flex items-start gap-2">
                        <Minus className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{limitation}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <Link
                  href={`/order?package=${pkg.slug}`}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                >
                  Order now <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {service.allowCustomQuote && (
        <div className="brand-card mt-12 flex flex-col items-start justify-between gap-4 p-7 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-white">Need something custom?</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Request a fixed-price quotation and we will scope it for you.
            </p>
          </div>
          <Link
            href={`/request-quote?service=${service.slug}`}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
          >
            Request a quotation <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
