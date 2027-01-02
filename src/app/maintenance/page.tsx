import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Bot, Clock, ShieldCheck, Wrench } from "lucide-react";
import { getMaintenanceSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Scheduled maintenance",
  description: "Amigo AI is briefly unavailable while we upgrade the platform.",
};

export default async function MaintenancePage() {
  await connection();
  const maintenance = await getMaintenanceSettings();

  return (
    <div className="brand-shell relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
      >
        <div className="brand-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
        <div className="absolute left-1/2 top-[-14rem] h-[34rem] w-[64rem] max-w-[170vw] -translate-x-1/2 rounded-full bg-orange-700/20 blur-[120px]" />
      </div>

      <main className="relative z-10 w-full max-w-2xl">
        <div className="mb-7 flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-700 shadow-[0_10px_30px_-12px_rgba(249,115,22,0.9)]">
            <Bot className="h-5 w-5 text-white" aria-hidden="true" />
          </span>
          <span className="text-xl font-semibold tracking-tight text-white">
            Amigo <span className="text-orange-400">AI</span>
          </span>
        </div>

        <div className="brand-card p-7 sm:p-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1.5 text-xs font-medium text-orange-200">
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            Maintenance in progress
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {maintenance.title}
          </h1>
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-zinc-400 sm:text-base">
            {maintenance.message}
          </p>

          {maintenance.expectedReturn ? (
            <div className="mt-6 flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
                  Expected return
                </p>
                <p className="mt-1 text-sm text-zinc-200">{maintenance.expectedReturn}</p>
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-300" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-zinc-400">
              Your assistants, leads, conversations and billing data are safe. Nothing is lost while
              we work.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/maintenance" className="brand-btn-primary">
              Check again
            </Link>
            <Link href="/admin/login" className="brand-btn-secondary">
              Admin sign in
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-zinc-500">
          We appreciate your patience while we make Amigo AI faster and more reliable.
        </p>
      </main>
    </div>
  );
}
