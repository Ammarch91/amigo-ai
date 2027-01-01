"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, Sparkles } from "lucide-react";
import { CATEGORY_ICONS } from "@/components/template-marketplace";

export type HeroTemplate = {
  id: string;
  name: string;
  category: string;
  description: string;
  tags: string[];
  keywords?: string[];
};

const SUGGESTIONS = [
  "Bakery",
  "Dental clinic",
  "Lead capture",
  "Bookings",
  "Real estate",
  "E-commerce",
  "SaaS support",
];

function score(template: HeroTemplate, needle: string): number {
  const name = template.name.toLowerCase();
  const category = template.category.toLowerCase();
  const description = template.description.toLowerCase();
  const tags = template.tags.map((tag) => tag.toLowerCase());
  const keywords = (template.keywords ?? []).map((word) => word.toLowerCase());

  if (name.startsWith(needle)) return 0;
  if (name.includes(needle)) return 1;
  if (keywords.some((word) => word.startsWith(needle))) return 2;
  if (keywords.some((word) => word.includes(needle))) return 3;
  if (category.includes(needle)) return 4;
  if (tags.some((tag) => tag.includes(needle))) return 5;
  if (description.includes(needle)) return 6;
  return -1;
}

export function HeroAgentSearch({ templates }: { templates: HeroTemplate[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const tokens = needle.split(/\s+/).filter(Boolean);
    return templates
      .map((template) => {
        const ranks = tokens.map((token) => score(template, token));
        const matched = ranks.filter((rank) => rank >= 0);
        if (matched.length === 0) return { template, rank: Infinity };
        // Templates matching more of the words rank first; ties go to the
        // strongest single field match.
        const best = Math.min(...matched);
        const average = matched.reduce((sum, rank) => sum + rank, 0) / matched.length;
        return { template, rank: -matched.length * 100 + best + average / 100 };
      })
      .filter((entry) => Number.isFinite(entry.rank))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 7)
      .map((entry) => entry.template);
  }, [query, templates]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  function choose(template: HeroTemplate) {
    setOpen(false);
    setQuery("");
    router.push(`/start?template=${encodeURIComponent(template.id)}`);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (results.length ? (index + 1) % results.length : 0));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) =>
        results.length ? (index - 1 + results.length) % results.length : 0,
      );
      return;
    }
    if (event.key === "Enter") {
      if (results[activeIndex]) {
        event.preventDefault();
        choose(results[activeIndex]);
      }
      return;
    }
    if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  const showResults = open && query.trim().length > 0;

  return (
    <div className="mx-auto mt-10 w-full max-w-4xl" ref={containerRef}>
      <div className="relative">
        <div className="brand-card border-emerald-500/25 p-2 shadow-[0_30px_90px_-45px_rgba(16,185,129,0.85)]">
          <div className="flex items-center gap-2">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Search className="h-5 w-5" aria-hidden="true" />
            </span>
            <label htmlFor="hero-agent-search" className="sr-only">
              Search the AI assistant you want to build
            </label>
            <input
              id="hero-agent-search"
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onKeyDown}
              placeholder="Search the assistant you want to build — bakery, dental, bookings…"
              autoComplete="off"
              className="h-11 w-full bg-transparent text-base text-white outline-none placeholder:text-zinc-600"
            />
            <button
              type="button"
              onClick={() => {
                if (results[activeIndex]) choose(results[activeIndex]);
                else inputRef.current?.focus();
              }}
              disabled={!query.trim()}
              className="brand-glow hidden shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40 sm:inline-flex"
            >
              Find it <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {showResults ? (
          <div className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0918] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
            {results.length > 0 ? (
              <ul className="max-h-[22rem] overflow-y-auto py-1.5">
                {results.map((template, index) => {
                  const Icon = CATEGORY_ICONS[template.category];
                  const isActive = index === activeIndex;
                  return (
                    <li key={template.id}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => choose(template)}
                        className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                          isActive ? "bg-emerald-500/15" : "hover:bg-white/5"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            isActive
                              ? "bg-emerald-500/25 text-emerald-200"
                              : "bg-white/5 text-zinc-400"
                          }`}
                        >
                          {Icon ? (
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Sparkles className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-white">
                              {template.name}
                            </span>
                            <span className="shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-zinc-400">
                              {template.category}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-zinc-500">
                            {template.description}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="px-4 py-5 text-center">
                <p className="text-sm text-zinc-300">
                  No assistant matches &ldquo;{query.trim()}&rdquo;.
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Try a different word, or start from scratch and tailor it yourself.
                </p>
                <Link
                  href="/auth/sign-up"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm text-emerald-300 hover:text-emerald-200"
                >
                  Create a custom assistant <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <span className="text-xs uppercase tracking-wider text-zinc-500">Popular</span>
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => {
              setQuery(suggestion);
              setActiveIndex(0);
              setOpen(true);
              inputRef.current?.focus();
            }}
            className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
          >
            {suggestion}
          </button>
        ))}
      </div>

      <p className="mt-4 text-center text-xs text-zinc-500">
        Pick an assistant, save a card for the 14-day trial, and it is ready to train — cancel anytime.
      </p>
    </div>
  );
}
