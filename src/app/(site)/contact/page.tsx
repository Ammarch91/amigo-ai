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
        title="Questions about Amigo AI?"
        highlight="We are happy to help"
        description="Ask about plans, setup or your account. Existing customers can open a support ticket straight from the dashboard for the fastest response."
        primary={{ href: "/auth/sign-up", label: "Start free trial" }}
        secondary={{ href: "/pricing", label: "See pricing" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-5">
          <aside className="lg:col-span-2">
            <div className="brand-panel p-6 sm:p-7 lg:sticky lg:top-24">
              <p className="brand-eyebrow mb-2">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Talk to us
              </p>
              <h2 className="text-lg font-semibold text-white">Direct contact</h2>
              <p className="mt-1 text-sm text-zinc-400">
                Prefer to reach us directly? Use the details below.
              </p>

              <dl className="mt-6 space-y-5">
                {settings.email && (
                  <ContactRow icon={Mail} label="Email">
                    <a
                      href={`mailto:${settings.email}`}
                      className="text-emerald-300 transition hover:text-emerald-200"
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
                {settings.website && (
                  <ContactRow icon={Globe2} label="Website">
                    <a
                      href={settings.website.startsWith("http") ? settings.website : `https://${settings.website}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-300 transition hover:text-emerald-200"
                    >
                      {settings.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                    </a>
                  </ContactRow>
                )}
                <ContactRow icon={Globe2} label="Coverage">
                  USA &amp; UK
                </ContactRow>
                <ContactRow icon={Clock} label="Response time">
                  Within one business day
                </ContactRow>
              </dl>

              <div className="mt-7 border-t border-white/[0.07] pt-5">
                <Link
                  href="/dashboard/support"
                  className="inline-flex items-center gap-1.5 text-sm text-emerald-300 transition hover:text-emerald-200"
                >
                  Open a support ticket <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </aside>

          <section className="lg:col-span-3">
            <div className="brand-panel p-6 sm:p-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Self-serve by default
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-white">
                Most answers live in the product
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                Amigo AI is a self-serve platform. Create an account, pick a plan
                and build your first assistant without waiting for a call. If you get
                stuck, our team is one message away.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-zinc-300">
                {[
                  { title: "Pricing & plans", body: "compare what each plan includes and start a free trial." },
                  { title: "Getting started", body: "the dashboard walks you through building and publishing an assistant." },
                  { title: "Account & billing", body: "manage your plan, invoices and payments from your dashboard." },
                ].map((item) => (
                  <li
                    key={item.title}
                    className="flex gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-200">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="text-white">{item.title}</strong> — {item.body}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/auth/sign-up" className="brand-btn-primary">
                  Create free account <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/faq" className="brand-btn-secondary">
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
      <span className="brand-icon-chip h-9 w-9 rounded-lg">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wider text-zinc-500">{label}</dt>
        <dd className="mt-0.5 text-sm text-white">{children}</dd>
      </div>
    </div>
  );
}
