import Link from "next/link";
import { ArrowRight, Globe2, Hexagon, Mail, MapPin, Phone } from "lucide-react";
import { getSettings } from "@/lib/settings";

const columns = [
  {
    title: "Explore",
    links: [
      { href: "/", label: "Home" },
      { href: "/pricing", label: "Pricing" },
      { href: "/faq", label: "FAQ" },
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Get started",
    links: [
      { href: "/pricing", label: "Compare plans" },
      { href: "/auth/sign-up", label: "Start free trial" },
      { href: "/auth/sign-in", label: "Sign in" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy-policy", label: "Privacy policy" },
      { href: "/terms-of-service", label: "Terms of service" },
    ],
  },
];

export async function SiteFooter() {
  const settings = await getSettings();
  const year = new Date().getFullYear();

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[#07060d]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[46rem] max-w-[95vw] -translate-x-1/2 rounded-full bg-emerald-700/10 blur-[120px]"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="brand-card relative overflow-hidden rounded-3xl p-8 sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-emerald-700/20 blur-[90px]"
          />
          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Ready to launch your first AI assistant?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
                Start a 14-day free trial, build an assistant in minutes and publish it
                to your website. Cancel anytime.
              </p>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row">
              <Link
                href="/auth/sign-up"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_14px_34px_-14px_rgba(16,185,129,0.95)] transition hover:opacity-90"
              >
                Start free trial <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.02] px-6 py-2.5 text-sm font-semibold text-white transition hover:border-emerald-500/40 hover:bg-white/5"
              >
                See pricing
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link
              href="/"
              aria-label="Amigo AI home"
              className="inline-flex items-center gap-2 text-white"
            >
              <Hexagon className="h-[20px] w-[20px]" strokeWidth={1.8} aria-hidden="true" />
              <span className="text-[17px] font-bold tracking-tight">Amigo AI</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-zinc-400">
              Build, train and publish AI support assistants for your website.
              Subscription plans for small teams, no coding required.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              {settings.email && (
                <a
                  href={`mailto:${settings.email}`}
                  className="inline-flex w-fit items-center gap-2 text-sm text-emerald-300 transition hover:text-emerald-200"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" /> {settings.email}
                </a>
              )}
              {settings.phone && (
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                  className="inline-flex w-fit items-center gap-2 text-sm text-emerald-300 transition hover:text-emerald-200"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" /> {settings.phone}
                </a>
              )}
              {settings.website && (
                <a
                  href={settings.website.startsWith("http") ? settings.website : `https://${settings.website}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-2 text-sm text-emerald-300 transition hover:text-emerald-200"
                >
                  <Globe2 className="h-4 w-4" aria-hidden="true" />{" "}
                  {settings.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                </a>
              )}
            </div>

            <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-400">
              <MapPin className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> USA
              &amp; UK
            </span>
          </div>

          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {column.title}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-zinc-400 transition hover:text-emerald-200"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {settings.legalName || settings.businessName}. All rights
            reserved.
          </p>
          <p>Subscription payments processed securely via Stripe.</p>
        </div>
      </div>
    </footer>
  );
}
