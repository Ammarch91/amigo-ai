import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Rocket, SlidersHorizontal, Sparkles } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = { title: "About" };

const pillars = [
  {
    icon: Sparkles,
    title: "Built for small teams",
    description:
      "You do not need a developer or an agency retainer. Pick a plan, build your assistant and publish it yourself.",
  },
  {
    icon: SlidersHorizontal,
    title: "You stay in control",
    description:
      "Train on your own content, set guardrails and hand off to a human whenever it matters. Your data stays yours.",
  },
  {
    icon: Rocket,
    title: "Live in minutes",
    description:
      "Embed a widget on your site or share a hosted link. Improve it over time from a dashboard that shows what is working.",
  },
];

const highlights = [
  { label: "Setup", value: "One afternoon" },
  { label: "Code required", value: "None" },
  { label: "Trial", value: "14 days free" },
];

export default async function AboutPage() {
  const settings = await getSettings();

  return (
    <div>
      <PageHero
        eyebrow="About us"
        icon={Building2}
        title="An AI assistant platform,"
        highlight="not an agency"
        description={`${settings.businessName} helps small businesses launch AI support assistants without code, retainers or long discovery calls. Sign up, build and publish — all from one dashboard.`}
        primary={{ href: "/auth/sign-up", label: "Start free trial" }}
        secondary={{ href: "/pricing", label: "See pricing" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-200">
              Our story
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Why we built Amigo AI
            </h2>
            <div className="mt-5 space-y-5 text-base leading-relaxed text-zinc-400">
              <p>
                Most small businesses lose hours answering the same questions and
                chasing the same messages. Hiring an agency to build a chatbot was slow
                and expensive, and DIY tools still needed a developer.
              </p>
              <p>
                Amigo AI closes that gap. It is a complete, self-serve platform: train
                an assistant on your content, connect the tools it needs and publish it
                to your website in an afternoon. No project managers, no fixed-price
                proposals, no waiting.
              </p>
              <p>
                You manage everything from your own dashboard — conversations, leads,
                bookings and billing. Upgrade, downgrade or cancel whenever your needs
                change, and only pay for the plan you are on.
              </p>
            </div>
          </div>

          <aside className="brand-panel relative h-fit overflow-hidden p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-emerald-500/20 blur-2xl"
            />
            <p className="brand-eyebrow relative">At a glance</p>
            <dl className="relative mt-5 space-y-4">
              {highlights.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3"
                >
                  <dt className="text-xs uppercase tracking-wider text-zinc-500">{item.label}</dt>
                  <dd className="text-sm font-medium text-white">{item.value}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>

        <section className="mt-16">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-200">
              Principles
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              What we focus on
            </h2>
            <p className="mt-3 text-zinc-400">
              Three principles behind every part of the product.
            </p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="brand-card group p-6 transition duration-300 hover:-translate-y-1 hover:border-emerald-500/30"
                >
                  <span className="brand-icon-chip">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-white">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <div className="brand-panel brand-glow relative mt-16 flex flex-col items-start justify-between gap-4 overflow-hidden p-8 sm:flex-row sm:items-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 -top-20 h-48 w-48 rounded-full bg-emerald-700/20 blur-[80px]"
          />
          <div className="relative">
            <h2 className="text-xl font-semibold text-white">
              See how far you get in a free trial
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Build a real assistant on your own content. Cancel anytime during the
              14-day trial.
            </p>
          </div>
          <div className="relative flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link href="/auth/sign-up" className="brand-btn-primary">
              Start free trial <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/pricing" className="brand-btn-secondary">
              Compare plans
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
