import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bot,
  CalendarCheck,
  Check,
  ClipboardCheck,
  Clock,
  Layers,
  Mail,
  MessageSquare,
  Plug,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Workflow,
  Wrench,
} from "lucide-react";
import { listPublishedServices } from "@/lib/catalog";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = { title: "Services" };

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Bot,
  Workflow,
  Mail,
  Plug,
  MessageSquare,
  CalendarCheck,
  ShoppingCart,
  ShieldCheck,
  Sparkles,
  Clock,
};

const included = [
  {
    icon: Search,
    title: "Discovery",
    description:
      "A call to map the process, the tools involved and who owns each step before we recommend anything.",
  },
  {
    icon: ClipboardCheck,
    title: "Fixed-price scope",
    description:
      "A written scope and price before work starts, so budgets do not drift mid-build.",
  },
  {
    icon: Wrench,
    title: "Build and test",
    description:
      "We build against your real cases and test with your team before anything goes live.",
  },
  {
    icon: BookOpen,
    title: "Handover",
    description:
      "Documentation, a walkthrough for your team and support after launch, not a silent drop-off.",
  },
];

const systems = [
  "Calendars",
  "Email inboxes",
  "Google Sheets",
  "CRMs",
  "Messaging apps",
  "Payment links",
  "Booking systems",
  "Support desks",
  "Websites and forms",
  "Accounting tools",
];

const faqs = [
  {
    question: "How long does a project take?",
    answer:
      "Timelines are agreed in the written scope before work begins. Most single-workflow builds are scheduled over a few weeks from kickoff, depending on access to your systems and how many edge cases we need to cover.",
  },
  {
    question: "Do we need technical staff on our side?",
    answer:
      "No. We ask for access to the tools involved and someone who knows the process well. Our team handles the build, testing and handover.",
  },
  {
    question: "Can you work with our existing systems?",
    answer:
      "Usually yes. We confirm each connection during scoping and flag anything that needs a paid plan or custom work before you commit.",
  },
  {
    question: "What happens after launch?",
    answer:
      "You get documentation and a walkthrough for your team. Monthly plans add monitoring, fixes and small changes; without a plan you can request changes as one-off work.",
  },
  {
    question: "How do payments work?",
    answer:
      "Quotes and invoices are issued before work begins and are paid via Payoneer. Nothing is charged automatically.",
  },
];

export default async function ServicesPage() {
  const services = await listPublishedServices();

  return (
    <div>
      <PageHero
        eyebrow="Services"
        icon={Layers}
        title="Hand off the tasks that"
        highlight="eat your day"
        description="Chatbots that answer customers, quotes and invoices that move on their own, calendars that fill themselves. Choose the service that matches the bottleneck you want gone."
        primary={{ href: "/request-quote", label: "Request a quotation" }}
        secondary={{ href: "/pricing", label: "See pricing" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Services we deliver
          </h2>
          <p className="mt-3 text-zinc-400">
            Every engagement is scoped with you, delivered by our team and
            supported after launch.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => {
            const Icon = iconMap[service.icon] ?? Bot;
            return (
              <Link
                key={service.id}
                href={`/services/${service.slug}`}
                className="brand-card group flex flex-col p-6 transition hover:border-violet-500/40"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-white">{service.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-400">
                  {service.shortDescription}
                </p>
                {service.deliveryInfo && (
                  <p className="mt-3 text-xs text-zinc-500">{service.deliveryInfo}</p>
                )}
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm text-violet-300">
                  View service{" "}
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>

        <section className="mt-16 border-t border-white/10 pt-14">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              What every engagement includes
            </h2>
            <p className="mt-3 text-zinc-400">
              The same delivery standard whether you book one workflow or a
              multi-system build.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {included.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="brand-card p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-16 grid gap-8 border-t border-white/10 pt-14 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Built around the tools you already use
            </h2>
            <p className="mt-3 max-w-xl text-zinc-400">
              We connect to the systems your team already works in rather than
              forcing a migration. Availability for your exact stack is confirmed
              during scoping.
            </p>
            <Link
              href="/contact"
              className="mt-5 inline-flex items-center gap-1.5 text-sm text-violet-300 transition hover:text-violet-200"
            >
              Ask about your stack <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="brand-card p-6 sm:p-7">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {systems.map((system) => (
                <span
                  key={system}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-sm text-zinc-300"
                >
                  <Check className="h-3.5 w-3.5 shrink-0 text-violet-400" aria-hidden="true" />
                  {system}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-16 border-t border-white/10 pt-14">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Common questions
            </h2>
            <p className="mt-3 text-zinc-400">
              Short answers to what clients usually ask before booking a build.
            </p>
          </div>
          <div className="mt-8 divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.02]">
            {faqs.map((faq) => (
              <details key={faq.question} className="group px-5 py-4 sm:px-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-white marker:hidden [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <Plus
                    className="h-4 w-4 shrink-0 text-violet-300 transition group-open:rotate-45"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
          <Link
            href="/faq"
            className="mt-5 inline-flex items-center gap-1.5 text-sm text-violet-300 transition hover:text-violet-200"
          >
            See all FAQs <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        <div className="brand-card mt-16 flex flex-col items-start justify-between gap-4 p-7 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Not sure which service fits?
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Describe the process that slows you down and we will recommend the
              smallest build that fixes it.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link
              href="/request-quote"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            >
              Request a quotation <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
            >
              Talk to us
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
