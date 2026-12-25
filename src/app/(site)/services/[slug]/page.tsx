import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getServiceBySlug } from "@/lib/catalog";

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

      <div className="brand-card mt-12 flex flex-col items-start justify-between gap-4 p-7 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">Included in every plan</h2>
          <p className="mt-1 text-sm text-zinc-400">
            This service is available across our three complete packages. Compare
            monthly and yearly pricing to find the right fit.
          </p>
        </div>
        <Link
          href="/pricing"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          View plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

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
