import type { Metadata } from "next";
import { QuoteRequestForm } from "@/components/site/quote-request-form";
import { listPublishedServices } from "@/lib/catalog";

export const metadata: Metadata = { title: "Request a quotation" };

export default async function RequestQuotePage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const params = await searchParams;
  const services = await listPublishedServices();
  const selected = services.find((s) => s.slug === params.service);

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-bold tracking-tight text-white">Request a custom quotation</h1>
        <p className="mt-4 text-zinc-400">
          Tell us what you are trying to automate. We will come back with a
          fixed price, delivery timeline and a payment request — no payment is
          taken now.
        </p>
      </div>
      <div className="mt-10">
        <QuoteRequestForm
          services={services.map((s) => ({ id: s.id, title: s.title }))}
          defaultServiceId={selected?.id ?? null}
        />
      </div>
    </div>
  );
}
