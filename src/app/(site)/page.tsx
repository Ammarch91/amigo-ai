import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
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
  Star,
} from "lucide-react";
import { listPublishedPackages, listPublishedServices } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { findVerifiedWorkspaceByDomain, getFirstReadyProject } from "@/lib/workspace";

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

const testimonials = [
  {
    quote:
      "I was sceptical about a chatbot for a bakery, but it's been brilliant. It answers allergen questions, takes pre-orders and points people to the right collection times. We've stopped losing Saturday orders to missed DMs, which used to happen every week.",
    name: "Hannah Whitfield",
    role: "Owner, The Little Bakery Co.",
    location: "Leeds, UK",
    initials: "HW",
    rating: 5,
  },
  {
    quote:
      "Our office manager used to spend her mornings calling people back. Now the bot books jobs straight into the calendar and only passes on the ones that need a human. Took about three weeks from kickoff to live.",
    name: "Marcus Bell",
    role: "Operations Manager, Bell & Sons Plumbing",
    location: "Austin, TX",
    initials: "MB",
    rating: 5,
  },
  {
    quote:
      "The booking reminders alone paid for it. No-shows are down and the front desk isn't chasing texts all day. Setup was smoother than I expected, and they actually tested it with our reception team before switching it on.",
    name: "Priya Raman",
    role: "Practice Manager, Northside Dental",
    location: "Manchester, UK",
    initials: "PR",
    rating: 5,
  },
  {
    quote:
      "We run a small store and needed help with order status and returns. The flow they built handles about 70% of our support email now. I'd have liked a bit more training on the dashboard, but the bot itself does exactly what was promised.",
    name: "Daniel Okafor",
    role: "Founder, Tarn Goods",
    location: "London, UK",
    initials: "DO",
    rating: 4,
  },
  {
    quote:
      "What stood out was that they asked about our process before recommending tools. We ended up with a simpler workflow than the one we originally asked for, and it's been running for months without issues.",
    name: "Rachel Kim",
    role: "Head of Operations, Fieldnote",
    location: "Bristol, UK",
    initials: "RK",
    rating: 5,
  },
  {
    quote:
      "We white-label the chatbots for a few of our clients now. Handover docs were clear, the pricing is straightforward, and support replies the same day. That's rare in this space, honestly.",
    name: "Tom Wylde",
    role: "Director, Wylde Media",
    location: "New York, NY",
    initials: "TW",
    rating: 5,
  },
];

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((index) => (
        <Star
          key={index}
          className={
            index <= rating
              ? "h-4 w-4 fill-amber-400 text-amber-400"
              : "h-4 w-4 text-white/20"
          }
        />
      ))}
    </div>
  );
}

export default async function HomePage() {
  const host = (await headers()).get("host");
  const workspace = await findVerifiedWorkspaceByDomain(host ?? "");
  if (workspace) {
    const projectId = await getFirstReadyProject(workspace.userId);
    if (projectId) redirect(`/a/${projectId}`);
  }

  const services = await listPublishedServices();
  const packages = await listPublishedPackages();

  return (
    <div>
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-sm text-violet-200">
              <Sparkles className="h-4 w-4" /> AI Automation Agency
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Automate the work that
              <span className="brand-gradient-text"> slows your business down</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400">
              BotFlow AI designs, builds and manages AI chatbots, workflow
              automation and CRM integrations for small businesses in the USA and
              UK. Tell us what you need — we scope it, build it and keep it
              running.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/pricing"
                className="brand-glow inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 font-medium text-white transition hover:opacity-90"
              >
                View pricing <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/request-quote"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-6 py-3 font-medium text-white transition hover:bg-white/5"
              >
                Request a custom quotation
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-white">
            Services we deliver
          </h2>
          <p className="mt-3 text-zinc-400">
            Every engagement is scoped with you, delivered by our team and
            supported after launch.
          </p>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => {
            const Icon = iconMap[service.icon] ?? Bot;
            return (
              <Link
                key={service.id}
                href={`/services/${service.slug}`}
                className="brand-card group p-6 transition hover:border-violet-500/40"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-lg font-semibold text-white">{service.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  {service.shortDescription}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm text-violet-300">
                  Learn more <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="border-y border-white/10 bg-white/[0.02]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Simple pricing, no surprises
            </h2>
            <p className="mt-3 text-zinc-400">
              One-time project pricing and monthly management plans. Prices are
              managed by our team and shown here live.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {packages.slice(0, 3).map((row) => (
              <div
                key={row.package.id}
                className={`brand-card p-6 ${row.package.isFeatured ? "border-violet-500/50" : ""}`}
              >
                {row.package.isFeatured && (
                  <span className="mb-3 inline-block rounded-full bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200">
                    Most popular
                  </span>
                )}
                <h3 className="text-lg font-semibold text-white">{row.package.name}</h3>
                <p className="mt-1 text-sm text-zinc-400">{row.package.tagline}</p>
                <div className="mt-5 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-white">
                    {formatMoney(row.package.priceCents, row.package.currency)}
                  </span>
                  <span className="text-sm text-zinc-400">
                    /{row.package.billingInterval ?? "one-time"}
                  </span>
                </div>
                {row.package.setupPriceCents > 0 && (
                  <p className="mt-1 text-sm text-zinc-500">
                    Plus {formatMoney(row.package.setupPriceCents, row.package.currency)} setup
                  </p>
                )}
                <Link
                  href={`/order?package=${row.package.slug}`}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
                >
                  Order this package
                </Link>
              </div>
            ))}
          </div>
          <div className="mt-10">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 text-sm text-violet-300 hover:text-violet-200"
            >
              See full pricing <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-white">
            What clients say
          </h2>
          <p className="mt-3 text-zinc-400">
            Feedback from recent projects — bookkeeping, clinics, trades and
            online stores.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((review) => (
            <figure key={review.name} className="brand-card flex flex-col p-6">
              <Stars rating={review.rating} />
              <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-zinc-300">
                &ldquo;{review.quote}&rdquo;
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3 border-t border-white/10 pt-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-xs font-semibold text-violet-200">
                  {review.initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{review.name}</p>
                  <p className="truncate text-xs text-zinc-500">
                    {review.role} · {review.location}
                  </p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="brand-card mx-auto max-w-4xl p-10 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-white">
            Not sure which service fits?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-zinc-400">
            Send us your requirements and we will come back with a scoped
            proposal, a fixed price and a delivery timeline — usually within one
            business day.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/request-quote"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 font-medium text-white transition hover:opacity-90"
            >
              Request a quotation
            </Link>
            <Link
              href="/services"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-6 py-3 font-medium text-white transition hover:bg-white/5"
            >
              Browse services
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
