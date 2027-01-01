import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Privacy policy" };

export default async function PrivacyPolicyPage() {
  const settings = await getSettings();

  return (
    <div>
      <section className="relative overflow-hidden border-b border-white/[0.07]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden"
        >
          <div className="brand-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
          <div className="absolute left-1/2 top-[-12rem] h-[24rem] w-[46rem] max-w-[140vw] -translate-x-1/2 rounded-full bg-emerald-700/15 blur-[110px]" />
        </div>
        <div className="relative mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
          <span className="brand-eyebrow justify-center">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Legal
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-white">Privacy policy</h1>
          <p className="mt-4 text-sm text-zinc-500">
            {settings.businessName} — how we handle your information.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="brand-panel divide-y divide-white/[0.07] p-6 sm:p-8">
          <section className="pb-6">
            <h2 className="text-lg font-semibold text-white">Information we collect</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              We collect the details you provide when you request a quotation or
              place an order: name, email, business name, country, website URL and
              your requirements. If you create an account we store your email,
              hashed password and session records.
            </p>
          </section>
          <section className="py-6">
            <h2 className="text-lg font-semibold text-white">How we use it</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              We use this information to scope, deliver and support your project,
              to issue invoices, to process payments through Stripe, and to
              communicate about your order. We do not sell your data.
            </p>
          </section>
          <section className="py-6">
            <h2 className="text-lg font-semibold text-white">Payments</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              Payments are processed by Stripe. Your card details are entered on
              Stripe&apos;s secure checkout and never touch our servers. We store only
              the payment reference, amount, currency, date and status.
            </p>
          </section>
          <section className="py-6">
            <h2 className="text-lg font-semibold text-white">Data retention</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              We keep order, invoice and payment records for as long as needed to
              meet tax and accounting obligations, and to support your service.
            </p>
          </section>
          <section className="pt-6">
            <h2 className="text-lg font-semibold text-white">Your rights</h2>
            <p className="mt-2 text-base leading-relaxed text-zinc-400">
              You can request access to, correction of, or deletion of your
              personal information by contacting us.
              {settings.email ? ` Email ${settings.email}.` : ""}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
