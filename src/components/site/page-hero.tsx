import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ComponentType } from "react";

type HeroAction = {
  href: string;
  label: string;
};

type PageHeroProps = {
  eyebrow: string;
  icon: ComponentType<{ className?: string }>;
  title: string;
  highlight: string;
  description: string;
  primary: HeroAction;
  secondary?: HeroAction;
};

export function PageHero({
  eyebrow,
  icon: Icon,
  title,
  highlight,
  description,
  primary,
  secondary,
}: PageHeroProps) {
  return (
    <section className="relative overflow-hidden border-b border-white/10">
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-sm text-violet-200">
            <Icon className="h-4 w-4" aria-hidden="true" /> {eyebrow}
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl">
            {title}
            <span className="brand-gradient-text"> {highlight}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400">
            {description}
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={primary.href}
              className="brand-glow inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 font-medium text-white transition hover:opacity-90"
            >
              {primary.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {secondary ? (
              <Link
                href={secondary.href}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-6 py-3 font-medium text-white transition hover:bg-white/5"
              >
                {secondary.label}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
