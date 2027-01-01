"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

export function RevenueViewFilter({
  value,
  from,
  to,
}: {
  value: "monthly" | "yearly";
  from?: string;
  to?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  function change(next: string) {
    const params = new URLSearchParams();
    if (next === "yearly") params.set("view", "yearly");
    if (from && to) {
      params.set("from", from);
      params.set("to", to);
    }
    const query = params.toString();
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Revenue view</span>
      <select
        value={value}
        onChange={(event) => change(event.target.value)}
        disabled={pending}
        className="appearance-none rounded-xl border border-white/10 bg-white/[0.03] py-2 pl-3.5 pr-9 text-xs font-medium text-zinc-200 outline-none transition [color-scheme:dark] hover:border-emerald-500/40 focus:border-emerald-500/70 focus:ring-2 focus:ring-emerald-500/15 disabled:opacity-60"
      >
        <option value="monthly" className="bg-[#182333] text-zinc-200">
          Monthly revenue
        </option>
        <option value="yearly" className="bg-[#182333] text-zinc-200">
          Yearly revenue
        </option>
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-zinc-500"
        aria-hidden="true"
      />
    </label>
  );
}
