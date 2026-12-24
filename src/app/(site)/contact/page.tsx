import type { Metadata } from "next";
import { QuoteRequestForm } from "@/components/site/quote-request-form";
import { listPublishedServices } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const services = await listPublishedServices();
  const settings = await getSettings();

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-bold tracking-tight text-white">Contact us</h1>
        <p className="mt-4 text-zinc-400">
          Send us your requirements and we will come back with a scoped proposal.
        </p>
      </div>

      <dl className="mt-8 grid gap-4 sm:grid-cols-2">
        {settings.email && (
          <div className="brand-card p-5">
            <dt className="text-xs uppercase tracking-wider text-zinc-500">Email</dt>
            <dd className="mt-1.5 text-sm text-white">
              <a href={`mailto:${settings.email}`} className="text-violet-300 hover:text-violet-200">
                {settings.email}
              </a>
            </dd>
          </div>
        )}
        {settings.phone && (
          <div className="brand-card p-5">
            <dt className="text-xs uppercase tracking-wider text-zinc-500">Phone</dt>
            <dd className="mt-1.5 text-sm text-white">{settings.phone}</dd>
          </div>
        )}
        {settings.address && (
          <div className="brand-card p-5">
            <dt className="text-xs uppercase tracking-wider text-zinc-500">Address</dt>
            <dd className="mt-1.5 text-sm text-white">{settings.address}</dd>
          </div>
        )}
        <div className="brand-card p-5">
          <dt className="text-xs uppercase tracking-wider text-zinc-500">Response time</dt>
          <dd className="mt-1.5 text-sm text-white">Within one business day</dd>
        </div>
      </dl>

      <div className="mt-10">
        <QuoteRequestForm services={services.map((s) => ({ id: s.id, title: s.title }))} />
      </div>
    </div>
  );
}
