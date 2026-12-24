import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ClipboardList,
  LifeBuoy,
  Rocket,
  Wrench,
} from "lucide-react";
import { getSettings } from "@/lib/settings";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = { title: "About" };

const steps = [
  {
    icon: ClipboardList,
    title: "Scope",
    description:
      "We map the process, agree what success looks like and quote a fixed price in writing.",
  },
  {
    icon: Wrench,
    title: "Build",
    description:
      "Our team builds and tests the workflow against your real cases, not demo data.",
  },
  {
    icon: Rocket,
    title: "Launch",
    description:
      "We switch it on with your team, hand over documentation and stay reachable.",
  },
  {
    icon: LifeBuoy,
    title: "Manage",
    description:
      "Monthly plans keep automations healthy as your tools and processes change.",
  },
];

export default async function AboutPage() {
  const settings = await getSettings();

  return (
    <div>
      <PageHero
        eyebrow="About us"
        icon={Building2}
        title="Automation delivered by people,"
        highlight="not a self-serve tool"
        description={`${settings.businessName} is a small agency that designs, builds and runs AI automation for businesses in the USA and UK. You work directly with the people doing the work.`}
        primary={{ href: "/contact", label: "Talk to us" }}
        secondary={{ href: "/services", label: "Browse services" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              What working with us looks like
            </h2>
            <p className="text-base leading-relaxed text-zinc-400">
              We start with the process, not the tool. Before recommending
              anything, we ask where the time goes and which steps keep your team
              busy. Then we design the smallest automation that fixes it.
            </p>
            <p className="text-base leading-relaxed text-zinc-400">
              You tell us the process you want to improve. We scope it, quote a
              fixed price, build it and hand it over with documentation. No
              self-service setup and no guessing at configuration.
            </p>
            <p className="text-base leading-relaxed text-zinc-400">
              Every project is tracked in your client dashboard, so you always
              know the status of the build, the invoices you have paid and what
              happens next. Monthly plans keep the automation running as your
              business changes.
            </p>
          </div>

          <aside className="brand-card h-fit p-6">
            <h2 className="text-sm font-semibold text-white">At a glance</h2>
            <dl className="mt-3 divide-y divide-white/10">
              <Stat label="Delivery model" value="Team delivered" />
              <Stat label="Coverage" value="USA & UK" />
              <Stat label="Engagement" value="Fixed-price scope" />
              <Stat label="Payments" value="Payoneer" />
            </dl>
          </aside>
        </div>

        <section className="mt-16">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              How we work
            </h2>
            <p className="mt-3 text-zinc-400">
              Four steps from first call to a live automation, with no mystery in
              between.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="brand-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-medium text-zinc-600">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <div className="brand-card mt-16 flex flex-col items-start justify-between gap-4 p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-semibold text-white">
              Tell us what is slowing your team down
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              We will come back with a scoped proposal, a fixed price and a
              delivery timeline — usually within one business day.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link
              href="/contact"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            >
              Contact us <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/services"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
            >
              Browse services
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <dt className="text-xs uppercase tracking-wider text-zinc-500">{label}</dt>
      <dd className="text-sm font-semibold text-white">{value}</dd>
    </div>
  );
}
