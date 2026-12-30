"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarRange, ChevronDown } from "lucide-react";

export function AnalyticsRangeFilter({
  value,
  options,
}: {
  value: string;
  options: { value: string; label: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  function change(next: string) {
    const url = next === "last12" ? pathname : `${pathname}?range=${encodeURIComponent(next)}`;
    startTransition(() => {
      router.push(url, { scroll: false });
    });
  }

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Revenue period</span>
      <CalendarRange
        className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-500"
        aria-hidden="true"
      />
      <select
        value={value}
        onChange={(event) => change(event.target.value)}
        disabled={pending}
        className={`appearance-none rounded-xl border border-white/10 bg-white/[0.04] py-2 pl-9 pr-8 text-xs font-medium text-zinc-200 outline-none transition hover:border-violet-500/40 focus:border-violet-500 disabled:opacity-60 ${
          pending ? "animate-pulse" : ""
        }`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-[#12101c] text-zinc-200">
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-zinc-500"
        aria-hidden="true"
      />
    </label>
  );
}
