"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarRange, RotateCcw } from "lucide-react";

const inputClass =
  "w-[142px] rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 outline-none transition [color-scheme:dark] focus:border-violet-500";

export function RevenueDateRangeFilter({
  from,
  to,
  view,
}: {
  from: string;
  to: string;
  view: "monthly" | "yearly";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [fromValue, setFromValue] = useState(from);
  const [toValue, setToValue] = useState(to);

  const invalid = !fromValue || !toValue || fromValue > toValue;
  const dirty = fromValue !== from || toValue !== to;

  function apply(event: React.FormEvent) {
    event.preventDefault();
    if (invalid) return;
    const params = new URLSearchParams();
    if (view === "yearly") params.set("view", "yearly");
    params.set("from", fromValue);
    params.set("to", toValue);
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    });
  }

  function reset() {
    startTransition(() => {
      router.push(view === "yearly" ? `${pathname}?view=yearly` : pathname, { scroll: false });
    });
  }

  return (
    <form onSubmit={apply} className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Start date
        </span>
        <span className="relative inline-flex items-center">
          <CalendarRange
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="date"
            value={fromValue}
            max={toValue || undefined}
            onChange={(event) => setFromValue(event.target.value)}
            disabled={pending}
            className={`${inputClass} pl-8`}
          />
        </span>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          End date
        </span>
        <span className="relative inline-flex items-center">
          <CalendarRange
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="date"
            value={toValue}
            min={fromValue || undefined}
            onChange={(event) => setToValue(event.target.value)}
            disabled={pending}
            className={`${inputClass} pl-8`}
          />
        </span>
      </label>

      <button
        type="submit"
        disabled={pending || invalid || !dirty}
        className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? "Applying…" : "Apply"}
      </button>

      <button
        type="button"
        onClick={reset}
        disabled={pending}
        title="Reset to default range"
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/5 disabled:opacity-40"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        Reset
      </button>

      {invalid ? (
        <p className="w-full text-[11px] text-red-400">End date must be on or after the start date.</p>
      ) : null}
    </form>
  );
}
