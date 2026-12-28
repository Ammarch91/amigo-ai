"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Hexagon, Menu, X } from "lucide-react";

const links = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function linkClass(active: boolean): string {
  return `rounded-full px-4 py-2 text-sm transition ${
    active
      ? "bg-white font-semibold text-[#111015] shadow-[0_1px_2px_rgba(0,0,0,0.3)]"
      : "text-[#9aa0ad] hover:bg-white/5 hover:text-white"
  }`;
}

export function SiteNavbarClient({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const cta = {
    href: signedIn ? "/dashboard" : "/auth/sign-up",
    label: signedIn ? "Dashboard" : "Get started",
  };

  return (
    <header className="sticky top-0 z-50 px-3 pb-2 pt-3 sm:px-4 sm:pb-3 sm:pt-4">
      <div className="mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] flex-col gap-2">
        <div className="flex h-14 items-center gap-2 rounded-full border border-white/10 bg-gradient-to-r from-[#292838] to-[#23222d] px-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_14px_44px_-18px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:gap-3 sm:px-3">
          <Link
            href="/"
            aria-label="BotFlow AI home"
            className="flex shrink-0 items-center gap-2 rounded-full px-2 py-1.5 text-white"
          >
            <Hexagon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            <span className="text-[17px] font-bold tracking-tight">BotFlow AI</span>
          </Link>

          <span className="hidden h-5 w-px shrink-0 bg-white/10 lg:block" aria-hidden="true" />

          <nav className="hidden items-center gap-2 lg:flex" aria-label="Main">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(pathname, link.href) ? "page" : undefined}
                className={linkClass(isActive(pathname, link.href))}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <span className="hidden h-5 w-px shrink-0 bg-white/10 lg:block" aria-hidden="true" />

          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href={signedIn ? "/dashboard" : "/auth/sign-in"}
              className="hidden rounded-full px-3 py-2 text-sm text-[#c7c9d1] transition hover:bg-white/5 hover:text-white sm:inline-flex"
            >
              Client Portal
            </Link>
            <Link
              href={cta.href}
              className="rounded-full bg-gradient-to-r from-[#6964f1] to-[#875df6] px-5 py-2 text-sm font-semibold text-white shadow-[0_10px_26px_-10px_rgba(105,100,241,0.95)] transition hover:brightness-110"
            >
              {cta.label}
            </Link>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-controls="site-mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#9aa0ad] transition hover:bg-white/5 hover:text-white lg:hidden"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open ? (
          <div
            id="site-mobile-menu"
            className="w-full rounded-3xl border border-white/10 bg-gradient-to-r from-[#292838] to-[#23222d] p-2 shadow-2xl backdrop-blur-xl lg:hidden"
          >
            <nav className="flex flex-col" aria-label="Mobile">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(pathname, link.href) ? "page" : undefined}
                  className={linkClass(isActive(pathname, link.href))}
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href={signedIn ? "/dashboard" : "/auth/sign-in"}
                onClick={() => setOpen(false)}
                className="mt-1 rounded-full px-4 py-2 text-sm text-violet-300 transition hover:bg-white/5 hover:text-violet-200"
              >
                Client Portal
              </Link>
            </nav>
          </div>
        ) : null}
      </div>
    </header>
  );
}
