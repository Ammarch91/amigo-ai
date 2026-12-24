import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Terms of service" };

export default async function TermsPage() {
  const settings = await getSettings();

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight text-white">Terms of service</h1>
      <p className="mt-4 text-sm text-zinc-500">
        {settings.businessName} — terms for using our services.
      </p>
      <div className="mt-8 space-y-6 text-base leading-relaxed text-zinc-400">
        <section>
          <h2 className="text-lg font-semibold text-white">Services</h2>
          <p className="mt-2">
            BotFlow AI provides AI chatbot development, business workflow
            automation, CRM and email integration, and ongoing management of
            those systems. The exact scope of each engagement is confirmed in
            writing before work starts.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Quotes and orders</h2>
          <p className="mt-2">
            Placing an order is a request for our team to review and confirm the
            scope. A binding agreement and invoice are issued once we confirm
            the price and delivery timeline. Prices shown on the site are
            starting points and may change once requirements are reviewed.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Payment</h2>
          <p className="mt-2">
            Payment is due by the date shown on your invoice and is collected
            through Payoneer. Work on a project begins once payment is received
            and verified by our team. Recurring management plans are invoiced
            each period; they are not automatically charged.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Changes and cancellation</h2>
          <p className="mt-2">
            Either side may cancel a recurring plan before the next invoice
            date. For one-time projects, work already completed is payable and
            a completed handover is delivered.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Responsibilities</h2>
          <p className="mt-2">
            You are responsible for the accuracy of the information you provide
            and for access to the systems we need to integrate with. We build on
            third-party platforms that we do not control.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Contact</h2>
          <p className="mt-2">
            Questions about these terms can be sent to us through the contact
            form.
            {settings.email ? ` Email ${settings.email}.` : ""}
          </p>
        </section>
      </div>
    </div>
  );
}
