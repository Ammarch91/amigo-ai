import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, HelpCircle, MessageSquare, Plus } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = { title: "FAQ" };

const groups = [
  {
    id: "getting-started",
    title: "Getting started",
    items: [
      {
        question: "What is BotFlow AI?",
        answer:
          "BotFlow AI is a self-serve platform for building AI support assistants for your website. You train an assistant on your own content, connect the tools you use and publish it in minutes — no code required.",
      },
      {
        question: "How do I get started?",
        answer:
          "Create a free account, pick a plan to start your trial, then follow the dashboard to build your first assistant. You can publish it to your site or share a hosted link as soon as it is ready.",
      },
      {
        question: "Do I need technical skills?",
        answer:
          "No. Everything is done from the dashboard with simple forms. If you can fill in a profile and paste some content, you can build an assistant.",
      },
      {
        question: "Who owns my content and data?",
        answer:
          "You do. Your knowledge base, conversations and leads belong to you, and you can export leads from your dashboard at any time.",
      },
    ],
  },
  {
    id: "plans-billing",
    title: "Plans and billing",
    items: [
      {
        question: "Is there a free trial?",
        answer:
          "Yes. Every plan starts with a 14-day free trial and no credit card is required. Build and test a real assistant before you decide.",
      },
      {
        question: "How is pricing decided?",
        answer:
          "Plans are priced by the number of assistants, monthly conversations and features you need. Compare the plans on the pricing page to see exactly what is included.",
      },
      {
        question: "How do I pay?",
        answer:
          "Plan payments are collected securely by card through Stripe. You start with a 14-day free trial and your saved card is charged automatically when the trial ends and each billing period after that. You can cancel anytime and access continues until the end of the paid period.",
      },
      {
        question: "Can I change plans later?",
        answer:
          "Yes. Upgrade or downgrade at any time from your dashboard. Changes take effect from your next billing period.",
      },
    ],
  },
  {
    id: "features",
    title: "Features and limits",
    items: [
      {
        question: "What can the assistant do?",
        answer:
          "It can answer questions from your knowledge base, capture leads, book appointments and trigger webhooks — depending on your plan. Higher plans unlock more integrations and higher limits.",
      },
      {
        question: "What happens if I reach my conversation limit?",
        answer:
          "Your assistant keeps working, but you will be prompted to upgrade for more monthly conversations. Your data and leads are never lost.",
      },
      {
        question: "Can I use my own domain?",
        answer:
          "Custom domains and white-label branding are available on higher plans. You can verify and connect your domain from the dashboard.",
      },
    ],
  },
  {
    id: "support",
    title: "Support",
    items: [
      {
        question: "How do I get help?",
        answer:
          "Open a support ticket from your dashboard and our team will reply. You can also email us directly using the details on the contact page.",
      },
      {
        question: "What if something breaks?",
        answer:
          "Report it through the dashboard or by email. Support for the platform is included with your plan.",
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <div>
      <PageHero
        eyebrow="FAQ"
        icon={HelpCircle}
        title="Straight answers before"
        highlight="you start"
        description="How plans work, how billing works and what your assistant can do. If your question is not here, ask us directly."
        primary={{ href: "#getting-started", label: "Browse answers" }}
        secondary={{ href: "/contact", label: "Ask a question" }}
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-4">
          <aside className="lg:col-span-1">
            <div className="brand-card p-6 lg:sticky lg:top-24">
              <h2 className="text-sm font-semibold text-white">On this page</h2>
              <nav className="mt-4" aria-label="FAQ sections">
                <ul className="space-y-2.5 text-sm">
                  {groups.map((group) => (
                    <li key={group.id}>
                      <Link
                        href={`#${group.id}`}
                        className="text-zinc-400 transition hover:text-white"
                      >
                        {group.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="text-sm text-zinc-400">
                  Still stuck? Send us the details and we will reply within one
                  business day.
                </p>
                <Link
                  href="/contact"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm text-violet-300 transition hover:text-violet-200"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" /> Contact
                  us
                </Link>
              </div>
            </div>
          </aside>

          <div className="lg:col-span-3">
            <div className="space-y-12">
              {groups.map((group) => (
                <section
                  key={group.id}
                  id={group.id}
                  className="scroll-mt-24"
                >
                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    {group.title}
                  </h2>
                  <div className="mt-5 divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.02]">
                    {group.items.map((item) => (
                      <details key={item.question} className="group px-5 py-4 sm:px-6">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-white marker:hidden [&::-webkit-details-marker]:hidden">
                          {item.question}
                          <Plus
                            className="h-4 w-4 shrink-0 text-violet-300 transition group-open:rotate-45"
                            aria-hidden="true"
                          />
                        </summary>
                        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                          {item.answer}
                        </p>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <div className="brand-card mt-14 flex flex-col items-start justify-between gap-4 p-7 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Did not find your answer?
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Ask us directly and we will reply with a clear answer, usually
                  within one business day.
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                >
                  Contact us <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/auth/sign-up"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
                >
                  Start free trial
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
