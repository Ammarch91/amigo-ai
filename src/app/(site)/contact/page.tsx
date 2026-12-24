import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Globe2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
} from "lucide-react";
import { QuoteRequestForm } from "@/components/site/quote-request-form";
import { PageHero } from "@/components/site/page-hero";
import { listPublishedServices } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const services = await listPublishedServices();
  const settings = await getSettings();

  return (
    <div>
      <PageHero
        eyebrow="Contact"
        icon={MessageSquare}
        title="Start with a conversation,"
        highlight="not a checkout"
        description="Send your requirements, questions or a rough idea. We reply with a scoped proposal, a fixed price and a delivery timeline — usually within one business day."
        primary={{ href: "#contact-form", label: "Send a message" }}
        secondary={{ href: "/pricing", label: "See pricing" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-5">
          <aside className="lg:col-span-2">
            <div className="brand-card p-6 sm:p-7 lg:sticky lg:top-24">
              <h2 className="text-lg font-semibold text-white">Direct contact</h2>
              <p className="mt-1 text-sm text-zinc-400">
                Prefer to reach us directly? Use the details below.
              </p>

              <dl className="mt-6 space-y-5">
                {settings.email && (
                  <ContactRow icon={Mail} label="Email">
                    <a
                      href={`mailto:${settings.email}`}
                      className="text-violet-300 transition hover:text-violet-200"
                    >
                      {settings.email}
                    </a>
                  </ContactRow>
                )}
                {settings.phone && (
                  <ContactRow icon={Phone} label="Phone">
                    {settings.phone}
                  </ContactRow>
                )}
                {settings.address && (
                  <ContactRow icon={MapPin} label="Address">
                    {settings.address}
                  </ContactRow>
                )}
                <ContactRow icon={Globe2} label="Coverage">
                  USA &amp; UK
                </ContactRow>
                <ContactRow icon={Clock} label="Response time">
                  Within one business day
                </ContactRow>
              </dl>

              <div className="mt-7 border-t border-white/10 pt-5">
                <Link
                  href="/request-quote"
                  className="inline-flex items-center gap-1.5 text-sm text-violet-300 transition hover:text-violet-200"
                >
                  Request a custom quotation <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </aside>

          <section id="contact-form" className="scroll-mt-24 lg:col-span-3">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Send a message
              </h2>
              <p className="mt-2 text-zinc-400">
                Tell us what you want to automate. No payment is taken now — we
                reply with the scope, the price and the timeline.
              </p>
            </div>
            <div className="mt-6">
              <QuoteRequestForm
                services={services.map((s) => ({ id: s.id, title: s.title }))}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function ContactRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wider text-zinc-500">{label}</dt>
        <dd className="mt-0.5 text-sm text-white">{children}</dd>
      </div>
    </div>
  );
}
