import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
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
  Layers,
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
      </div>
    </div>
  );
}
