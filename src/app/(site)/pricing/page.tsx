import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Minus, Receipt } from "lucide-react";
import { listPublishedPackages } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = { title: "Pricing" };

export default async function PricingPage() {
  const rows = await listPublishedPackages();

  return (
    <div>
      <PageHero
        eyebrow="Transparent pricing"
        icon={Receipt}
        title="Clear pricing,"
        highlight="no surprises"
        description="One-time builds and monthly management plans for small businesses in the USA and UK. Every project is confirmed in writing before you pay — you always know the scope, the price and what happens next."
        primary={{ href: "#plans", label: "Browse plans" }}
        secondary={{ href: "/request-quote", label: "Request a custom quote" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {rows.length === 0 && (
          <div className="brand-card p-8 text-center text-zinc-400">
            Pricing is being updated. Please check back shortly.
          </div>
        )}

        {rows.length > 0 && (
          <section id="plans" className="scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-white">Plans</h2>
                <p className="mt-2 text-sm text-zinc-500">
                  Pick a plan or send us your requirements for a custom scope.
                </p>
              </div>
              <p className="text-sm text-zinc-500">{rows.length} plans available</p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((row) => {
                const pkg = row.package;
                return (
                  <div
                    key={pkg.id}
                    className={`brand-card flex flex-col p-6 ${pkg.isFeatured ? "border-violet-500/50" : ""}`}
                  >
                    {pkg.isFeatured && (
                      <span className="mb-3 inline-block w-fit rounded-full bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200">
                        Most popular
                      </span>
                    )}
                    <p className="text-[11px] font-medium uppercase tracking-wider text-violet-300">
                      {row.serviceTitle ?? "General plan"}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-white">{pkg.name}</h3>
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
                      <ul className="mt-5 flex-1 space-y-2 text-sm text-zinc-300">
                        {pkg.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {pkg.limitations.length > 0 && (
                      <ul className="mt-4 space-y-2 text-sm text-zinc-500">
                        {pkg.limitations.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Minus className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <Link
                      href={`/order?package=${pkg.slug}`}
                      className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                    >
                      Order this plan <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div className="brand-card mt-14 flex flex-col items-start justify-between gap-4 p-7 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-white">Need a custom quote?</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Scoped pricing for one-off builds, multi-system integrations and
              enterprise workflows.
            </p>
          </div>
          <Link
            href="/request-quote"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
          >
            Request a quotation <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
