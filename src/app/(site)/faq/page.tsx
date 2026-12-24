import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, HelpCircle, MessageSquare, Plus } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = { title: "FAQ" };

const groups = [
  {
    id: "working-together",
    title: "Working together",
    items: [
      {
        question: "What kind of businesses do you work with?",
        answer:
          "Small and mid-sized teams in the USA and UK, usually between 2 and 50 people. We work best where one process — enquiries, booking, quotes or support — takes up a lot of time every week.",
      },
      {
        question: "Do we need technical staff on our side?",
        answer:
          "No. We ask for access to the tools involved and someone who knows the process well. Our team handles the build, testing and documentation.",
      },
      {
        question: "Can you work with our existing tools?",
        answer:
          "Usually yes. We confirm each connection during scoping and flag anything that needs a paid plan or custom work before you commit.",
      },
      {
        question: "Who owns the automation and the data?",
        answer:
          "You do. Automations run in your accounts, and we document how each one is set up so you are never locked in.",
      },
    ],
  },
  {
    id: "builds",
    title: "Builds and timelines",
    items: [
      {
        question: "How long does a build take?",
        answer:
          "Timelines are agreed in the written scope before work begins. Most single-workflow builds are scheduled over a few weeks from kickoff, depending on access to your systems and how many edge cases we need to cover.",
      },
      {
        question: "What do you need from us to start?",
        answer:
          "A short description of the process, access to the relevant tools such as your calendar, inbox, CRM or spreadsheets, and one person who can answer questions and approve the final flow.",
      },
      {
        question: "What happens if the scope changes mid-build?",
        answer:
          "We pause, explain the impact and agree a revised scope and price in writing before continuing. Nothing extra is billed without your approval.",
      },
      {
        question: "Do you test before launch?",
        answer:
          "Yes. We test against your real cases and walk your team through the flow before switching it on.",
      },
    ],
  },
  {
    id: "pricing-payments",
    title: "Pricing and payments",
    items: [
      {
        question: "How is pricing decided?",
        answer:
          "Every service is scoped individually. You get a fixed price and delivery timeline in writing before work starts. Listed packages show the starting prices for common builds.",
      },
      {
        question: "Are there any monthly costs?",
        answer:
          "Only if you choose a monthly management plan, or if the tools we connect charge their own subscriptions. Third-party subscription costs are yours and are confirmed during scoping.",
      },
      {
        question: "How do I pay?",
        answer:
          "Invoices are paid via Payoneer using the reference shown on the invoice. We verify the payment before starting or continuing work.",
      },
      {
        question: "Can I stop a monthly plan?",
        answer:
          "Monthly plans are billed per period. Contact us before the next renewal to change or stop a plan. Work already delivered is not refunded.",
      },
    ],
  },
  {
    id: "after-launch",
    title: "After launch",
    items: [
      {
        question: "What support is included?",
        answer:
          "Every build includes documentation and a handover walkthrough. Ongoing monitoring, fixes and small changes are covered by a monthly plan; without a plan you can request changes as one-off work.",
      },
      {
        question: "What if something breaks?",
        answer:
          "Report it through your dashboard or by email and we will investigate. How the fix is billed depends on whether you are on a management plan.",
      },
      {
        question: "Can you add more automations later?",
        answer:
          "Yes. Most clients start with one workflow and add more once it is live. Each addition is scoped and quoted separately.",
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
        highlight="you commit"
        description="How we scope builds, how payments work and what happens after launch. If your question is not here, ask us directly."
        primary={{ href: "#working-together", label: "Browse answers" }}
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
                  href="/request-quote"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
                >
                  Request a quotation
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
