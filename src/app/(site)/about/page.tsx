import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "About" };

export default async function AboutPage() {
  const settings = await getSettings();

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight text-white">
        About {settings.businessName}
      </h1>
      <div className="mt-6 space-y-5 text-base leading-relaxed text-zinc-400">
        <p>
          {settings.businessName} is an AI automation agency. We design, build
          and operate AI chatbots, workflow automation and business integrations
          for small companies in the USA and UK.
        </p>
        <p>
          We are a service business, not a self-service tool. You tell us the
          process you want to improve, we scope it, quote a fixed price, build
          it and hand it over with documentation. Monthly management plans keep
          the automation running as your business changes.
        </p>
        <p>
          Every project is tracked in our client dashboard, so you always know
          the status of the build, the invoices you have paid and what is
          happening next.
        </p>
      </div>

      <div className="brand-card mt-12 grid gap-6 p-7 sm:grid-cols-3">
        <Stat title="Delivery model" value="Team delivered" />
        <Stat title="Coverage" value="USA & UK" />
        <Stat title="Payments" value="Payoneer" />
      </div>

      <div className="mt-10">
        <Link
          href="/contact"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          Talk to us <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

function Stat({ title, value }: { title: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-zinc-500">{title}</p>
      <p className="mt-2 text-lg font-semibold text-white">{value}</p>
    </div>
  );
}
