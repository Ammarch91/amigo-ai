import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bot,
  BookOpen,
  CalendarCheck,
  Check,
  Globe,
  Inbox,
  MessagesSquare,
  Plug,
  ShieldCheck,
  Sparkles,
  Star,
  Workflow,
} from "lucide-react";
import { listPublishedPlans } from "@/lib/catalog";
import { AGENT_TEMPLATES } from "@/lib/agent-templates";
import { findVerifiedWorkspaceByDomain, getFirstReadyProject } from "@/lib/workspace";
import { getSession } from "@/lib/session";
import { PricingPlans } from "@/components/site/pricing-plans";
import { HeroAgentSearch } from "@/components/site/hero-agent-search";
import { DashboardPreview } from "@/components/site/dashboard-preview";

const features = [
  {
    icon: Bot,
    title: "Train on your content",
    description:
      "Upload your FAQs, policies and product docs. Your assistant answers in your brand voice, not a generic script.",
  },
  {
    icon: Plug,
    title: "Plug into your stack",
    description:
      "Connect Google Sheets, calendars and webhooks so your assistant can look things up and take action.",
  },
  {
    icon: MessagesSquare,
    title: "Publish anywhere",
    description:
      "Drop a chat widget on your site or share a hosted link. Go live in a single click, no developer required.",
  },
  {
    icon: Inbox,
    title: "Capture every lead",
    description:
      "Every conversation becomes a lead with contact details and transcripts, ready to export when you need them.",
  },
  {
    icon: CalendarCheck,
    title: "Book appointments",
    description:
      "Let the assistant check availability and book meetings directly into your calendar while you sleep.",
  },
  {
    icon: ShieldCheck,
    title: "Stay in control",
    description:
      "Guardrails, human handoff and conversation archiving keep quality high and your data protected.",
  },
];

const steps = [
  {
    title: "Pick a plan",
    description: "Start a free trial on the plan that fits your team. Upgrade or downgrade anytime.",
  },
  {
    title: "Build your assistant",
    description: "Give it a name, add your knowledge and connect the tools it needs. No code involved.",
  },
  {
    title: "Publish and improve",
    description: "Embed it on your site, then watch conversations and leads roll in from your dashboard.",
  },
];

const testimonials = [
  {
    quote:
      "We had our first assistant live the same afternoon we signed up. It answers allergen questions and takes pre-orders, so we stopped losing weekend messages.",
    name: "Hannah Whitfield",
    role: "Owner, The Little Bakery Co.",
    location: "Leeds, UK",
    initials: "HW",
    rating: 5,
  },
  {
    quote:
      "The dashboard is simple enough that our office manager runs it herself. Bookings land straight in the calendar and only the tricky jobs reach a human.",
    name: "Marcus Bell",
    role: "Operations Manager, Bell & Sons Plumbing",
    location: "Austin, TX",
    initials: "MB",
    rating: 5,
  },
  {
    quote:
      "Booking reminders paid for the subscription in the first month. No-shows are down and the front desk isn't chasing texts all day.",
    name: "Priya Raman",
    role: "Practice Manager, Northside Dental",
    location: "Manchester, UK",
    initials: "PR",
    rating: 5,
  },
];

const trustPoints = [
  "14-day free trial",
  "No code required",
  "Cancel anytime",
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

  const plans = await listPublishedPlans();
  const session = await getSession();
  const heroTemplates = AGENT_TEMPLATES.map((template) => ({
    id: template.id,
    name: template.name,
    category: template.category,
    description: template.description,
    tags: template.tags,
    keywords: template.keywords,
  }));

  return (
    <div>
      <section className="relative overflow-hidden border-b border-white/[0.07]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[64rem] overflow-hidden"
        >
          <div className="brand-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
          <div className="absolute left-1/2 top-[-14rem] h-[34rem] w-[62rem] max-w-[150vw] -translate-x-1/2 rounded-full bg-orange-700/20 blur-[120px]" />
          <div className="absolute right-[-8rem] top-[12rem] h-[24rem] w-[24rem] rounded-full bg-orange-800/10 blur-[110px]" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-4 py-1.5 text-sm text-orange-200">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> AI assistant platform
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Build an AI assistant for your website
              <span className="brand-gradient-text"> in minutes</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400">
              Amigo AI gives small teams everything they need to launch a
              support assistant — train it on your content, connect your tools and
              publish it to your site. All in one self-serve dashboard.
            </p>
            <p className="mx-auto mt-3 text-sm text-zinc-500">
              Search the assistant you want to build — we have {heroTemplates.length} ready-made
              blueprints you can tailor in minutes.
            </p>
            <HeroAgentSearch templates={heroTemplates} />
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {trustPoints.map((point) => (
                <span key={point} className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                  <Check className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
                  {point}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-14 sm:mt-16 lg:mt-20">
            <DashboardPreview />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3.5 py-1 text-xs font-medium text-orange-200">
            Features
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-white">
            Everything you need to run support on autopilot
          </h2>
          <p className="mt-3 text-zinc-400">
            One platform for training, publishing and improving your assistant —
            without touching code.
          </p>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="brand-card group relative overflow-hidden p-6 transition duration-300 hover:-translate-y-1 hover:border-orange-500/30"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-orange-500/10 blur-2xl transition group-hover:bg-orange-500/20"
                />
                <span className="brand-icon-chip relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="relative mt-5 text-lg font-semibold text-white">{feature.title}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-zinc-400">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-y border-white/[0.07] bg-white/[0.015]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3.5 py-1 text-xs font-medium text-orange-200">
              How it works
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white">
              From sign-up to live in an afternoon
            </h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <div
                key={step.title}
                className="brand-card group relative p-6 transition duration-300 hover:-translate-y-1 hover:border-orange-500/30"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-700 text-sm font-semibold text-white shadow-[0_12px_28px_-14px_rgba(249,115,22,0.95)]">
                  {index + 1}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{step.description}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            {[
              { icon: BookOpen, label: "Knowledge base" },
              { icon: Workflow, label: "Webhook automation" },
              { icon: Globe, label: "Custom domain" },
              { icon: Check, label: "Lead export" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-sm text-zinc-300 transition hover:border-orange-500/30 hover:text-white"
                >
                  <Icon className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" /> {item.label}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      <section id="pricing" className="scroll-mt-20">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3.5 py-1 text-xs font-medium text-orange-200">
              Plans &amp; pricing
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white">
              Simple plans that grow with you
            </h2>
            <p className="mt-3 text-zinc-400">
              Start with a free trial. Switch between monthly and yearly billing to
              compare, and upgrade whenever you need more.
            </p>
          </div>

          <div className="mt-12">
            <PricingPlans plans={plans} signedIn={Boolean(session?.user)} />
          </div>

          <div className="mt-10 text-center">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 text-sm text-orange-300 transition hover:text-orange-200"
            >
              Compare plans in detail <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-white/[0.07] bg-white/[0.015]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3.5 py-1 text-xs font-medium text-orange-200">
              Customer stories
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white">
              Teams that switched to Amigo AI
            </h2>
            <p className="mt-3 text-zinc-400">
              Bakeries, clinics, trades and online stores running support on
              autopilot.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {testimonials.map((review) => (
              <figure
                key={review.name}
                className="brand-card flex flex-col p-6 transition duration-300 hover:-translate-y-1 hover:border-orange-500/30"
              >
                <Stars rating={review.rating} />
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-zinc-300">
                  &ldquo;{review.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t border-white/[0.07] pt-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500/20 text-xs font-semibold text-orange-100">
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
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="brand-panel brand-glow relative mx-auto max-w-4xl overflow-hidden p-10 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 h-56 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-700/25 blur-[90px]"
          />
          <div className="relative">
            <span className="brand-eyebrow justify-center">
              <Bot className="h-4 w-4" aria-hidden="true" /> Get started free
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white">
              Launch your first assistant today
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-zinc-400">
              Start a free trial and publish a trained support assistant to your
              website in minutes. Upgrade only when you are ready.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/auth/sign-up" className="brand-btn-primary px-6 py-3">
                Start free trial <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/pricing" className="brand-btn-secondary px-6 py-3">
                See plans
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
