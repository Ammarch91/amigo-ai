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
        <div className="max-w-3xl space-y-5">
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Why we built BotFlow AI
          </h2>
          <p className="text-base leading-relaxed text-zinc-400">
            Most small businesses lose hours answering the same questions and
            chasing the same messages. Hiring an agency to build a chatbot was slow
            and expensive, and DIY tools still needed a developer.
          </p>
          <p className="text-base leading-relaxed text-zinc-400">
            BotFlow AI closes that gap. It is a complete, self-serve platform: train
            an assistant on your content, connect the tools it needs and publish it
            to your website in an afternoon. No project managers, no fixed-price
            proposals, no waiting.
          </p>
          <p className="text-base leading-relaxed text-zinc-400">
            You manage everything from your own dashboard — conversations, leads,
            bookings and billing. Upgrade, downgrade or cancel whenever your needs
            change, and only pay for the plan you are on.
          </p>
        </div>

        <section className="mt-16">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-white">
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
                <div key={pillar.title} className="brand-card p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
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

        <div className="brand-card mt-16 flex flex-col items-start justify-between gap-4 p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-semibold text-white">
              See how far you get in a free trial
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Build a real assistant on your own content. No card required, cancel
              anytime.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link
              href="/auth/sign-up"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            >
              Start free trial <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
            >
              Compare plans
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
