import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { listPublishedServices } from "@/lib/catalog";

export const metadata: Metadata = { title: "Solutions" };

export default async function SolutionsPage() {
  const services = await listPublishedServices();

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-bold tracking-tight text-white">Solutions</h1>
        <p className="mt-4 text-zinc-400">
          Where AI automation typically delivers the most value for small
          service businesses.
        </p>
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        {services.map((service, index) => (
          <div key={service.id} className="brand-card p-7">
            <span className="text-xs font-semibold uppercase tracking-widest text-violet-400">
              Solution {String(index + 1).padStart(2, "0")}
            </span>
            <h2 className="mt-3 text-xl font-semibold text-white">{service.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              {service.description || service.shortDescription}
            </p>
            <Link
              href={`/services/${service.slug}`}
              className="mt-5 inline-flex items-center gap-1.5 text-sm text-violet-300 hover:text-violet-200"
            >
              Service details <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
