"use client";

import type { BillingCycle } from "@/lib/pricing";

export function BillingToggle({
  value,
  onChange,
  maxSavings = 0,
}: {
  value: BillingCycle;
  onChange: (value: BillingCycle) => void;
  maxSavings?: number;
}) {
  return (
    <div
      role="group"
      aria-label="Billing period"
      className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] p-1"
    >
      {(["monthly", "yearly"] as const).map((cycle) => {
        const active = value === cycle;
        return (
          <button
            key={cycle}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(cycle)}
            className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
              active
                ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_10px_28px_-14px_rgba(139,92,246,0.95)]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            {cycle === "monthly" ? "Monthly" : "Yearly"}
            {cycle === "yearly" && maxSavings > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  active ? "bg-white/20 text-white" : "bg-emerald-500/15 text-emerald-300"
                }`}
              >
                Save {maxSavings}%
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
