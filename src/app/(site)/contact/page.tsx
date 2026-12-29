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
  Sparkles,
} from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const settings = await getSettings();

  return (
    <div>
      <PageHero
        eyebrow="Contact"
        icon={MessageSquare}
        title="Questions about BotFlow AI?"
        highlight="We are happy to help"
        description="Ask about plans, setup or your account. Existing customers can open a support ticket straight from the dashboard for the fastest response."
        primary={{ href: "/auth/sign-up", label: "Start free trial" }}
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
                  href="/dashboard/support"
                  className="inline-flex items-center gap-1.5 text-sm text-violet-300 transition hover:text-violet-200"
                >
                  Open a support ticket <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </aside>

          <section className="lg:col-span-3">
            <div className="brand-card p-6 sm:p-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1 text-xs font-medium text-violet-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Self-serve by default
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-white">
                Most answers live in the product
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                BotFlow AI is a self-serve platform. Create an account, pick a plan
                and build your first assistant without waiting for a call. If you get
                stuck, our team is one message away.
              </p>

              <ul className="mt-6 space-y-4 text-sm text-zinc-300">
                <li className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-500" />
                  <span>
                    <strong className="text-white">Pricing &amp; plans</strong> — compare
                    what each plan includes and start a free trial.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-500" />
                  <span>
                    <strong className="text-white">Getting started</strong> — the
                    dashboard walks you through building and publishing an assistant.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-500" />
                  <span>
                    <strong className="text-white">Account &amp; billing</strong> — manage
                    your plan, invoices and payments from your dashboard.
                  </span>
                </li>
              </ul>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/auth/sign-up"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                >
                  Create free account <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/faq"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
                >
                  Read the FAQ
                </Link>
              </div>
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
