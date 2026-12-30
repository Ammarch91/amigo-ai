import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Terms of service" };

export default async function TermsPage() {
  const settings = await getSettings();

  return (
    <div>
      <section className="relative overflow-hidden border-b border-white/[0.07]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden"
        >
          <div className="brand-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
          <div className="absolute left-1/2 top-[-12rem] h-[24rem] w-[46rem] max-w-[140vw] -translate-x-1/2 rounded-full bg-violet-600/15 blur-[110px]" />
        </div>
        <div className="relative mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
          <span className="brand-eyebrow justify-center">
            <FileText className="h-4 w-4" aria-hidden="true" /> Legal
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-white">Terms of service</h1>
          <p className="mt-4 text-sm text-zinc-500">
            {settings.businessName} — terms for using our services.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="brand-panel divide-y divide-white/[0.07] p-6 sm:p-8">
          <section className="pb-6">
            <h2 className="text-lg font-semibold text-white">Services</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              Amigo AI provides AI chatbot development, business workflow
              automation, CRM and email integration, and ongoing management of
              those systems. The exact scope of each engagement is confirmed in
              writing before work starts.
            </p>
          </section>
          <section className="py-6">
            <h2 className="text-lg font-semibold text-white">Quotes and orders</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              Placing an order is a request for our team to review and confirm the
              scope. A binding agreement and invoice are issued once we confirm
              the price and delivery timeline. Prices shown on the site are
              starting points and may change once requirements are reviewed.
            </p>
          </section>
          <section className="py-6">
            <h2 className="text-lg font-semibold text-white">Payment</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              Payment is due by the date shown on your invoice and is collected
              through Payoneer. Work on a project begins once payment is received
              and verified by our team. Recurring management plans are invoiced
              each period; they are not automatically charged.
            </p>
          </section>
          <section className="py-6">
            <h2 className="text-lg font-semibold text-white">Changes and cancellation</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              Either side may cancel a recurring plan before the next invoice
              date. For one-time projects, work already completed is payable and
              a completed handover is delivered.
            </p>
          </section>
          <section className="py-6">
            <h2 className="text-lg font-semibold text-white">Responsibilities</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              You are responsible for the accuracy of the information you provide
              and for access to the systems we need to integrate with. We build on
              third-party platforms that we do not control.
            </p>
          </section>
          <section className="pt-6">
            <h2 className="text-lg font-semibold text-white">Contact</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              Questions about these terms can be sent to us through the contact
              form.
              {settings.email ? ` Email ${settings.email}.` : ""}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
