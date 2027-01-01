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
    <section className="relative overflow-hidden border-b border-white/[0.07]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden"
      >
        <div className="brand-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
        <div className="absolute left-1/2 top-[-12rem] h-[26rem] w-[52rem] max-w-[140vw] -translate-x-1/2 rounded-full bg-emerald-700/15 blur-[110px]" />
      </div>
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-sm text-emerald-200">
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
            <Link href={primary.href} className="brand-btn-primary brand-glow px-6 py-3">
              {primary.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {secondary ? (
              <Link href={secondary.href} className="brand-btn-secondary px-6 py-3">
                {secondary.label}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
