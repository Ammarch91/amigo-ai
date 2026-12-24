import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessageSquare } from "lucide-react";

export const metadata: Metadata = { title: "Live demos" };

const demos = [
  {
    name: "Customer support chatbot",
    channel: "Website chat",
    description:
      "A support bot that answers common questions, captures order details and hands off to a human when it cannot help.",
  },
  {
    name: "Lead generation chatbot",
    channel: "Website + WhatsApp",
    description:
      "Qualifies inbound enquiries, captures budget and timeline, then pushes qualified leads into your CRM with a summary.",
  },
  {
    name: "Appointment booking bot",
    channel: "Website chat",
    description:
      "Checks live availability, books the slot, sends confirmations and reminders, and reschedules when plans change.",
  },
  {
    name: "E-commerce assistant",
    channel: "Store chat",
    description:
      "Recommends products, answers shipping and returns questions, and recovers abandoned carts with a follow-up message.",
  },
];

export default function LiveDemosPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-bold tracking-tight text-white">Live demos</h1>
        <p className="mt-4 text-zinc-400">
          Sample conversations we build for small businesses. Book a walkthrough
          and we will show the workflow end to end.
        </p>
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        {demos.map((demo) => (
          <div key={demo.name} className="brand-card p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                <MessageSquare className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-white">{demo.name}</h2>
                <p className="text-xs uppercase tracking-wider text-zinc-500">
                  {demo.channel}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400">{demo.description}</p>
            <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-zinc-300">
              <p className="text-zinc-500">Sample bot reply</p>
              <p className="mt-2 leading-relaxed">
                “Hi! I can help with that. To get you the right answer, could you
                share your order number and email address?”
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="brand-card mt-12 flex flex-col items-start justify-between gap-4 p-7 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">Want a demo for your business?</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Request a quotation and we will build a demo of your own workflow.
          </p>
        </div>
        <Link
          href="/request-quote"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          Request a quotation <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
