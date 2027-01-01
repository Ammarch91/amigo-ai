"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  Bot,
  CalendarClock,
  CircleDollarSign,
  CreditCard,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Receipt,
  Repeat,
  ScrollText,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { ThemeToggle } from "@/components/theme-toggle";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
};

const sections: { heading?: string; items: NavItem[] }[] = [
  {
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true }],
  },
  {
    heading: "Customers",
    items: [
      { href: "/admin/customers", label: "Customers", icon: Users },
      { href: "/admin/projects", label: "Assistants", icon: Bot },
      { href: "/admin/leads", label: "Leads", icon: Inbox },
      { href: "/admin/bookings", label: "Bookings", icon: CalendarClock },
    ],
  },
  {
    heading: "Billing",
    items: [
      { href: "/admin/subscriptions", label: "Subscriptions", icon: Repeat },
      { href: "/admin/payments", label: "Payments", icon: CreditCard },
      { href: "/admin/invoices", label: "Invoices", icon: Receipt },
      { href: "/admin/reports", label: "Revenue & reports", icon: TrendingUp },
      { href: "/admin/packages", label: "Plans & pricing", icon: CircleDollarSign },
    ],
  },
  {
    heading: "Operations",
    items: [
      { href: "/admin/notifications", label: "Notifications", icon: Bell },
      { href: "/admin/tickets", label: "Support tickets", icon: LifeBuoy },
      { href: "/admin/admins", label: "Admin users", icon: ShieldCheck },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

function initials(name: string, email: string) {
  const source = name?.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function AdminSidebar({
  email,
  name,
  unreadCount = 0,
}: {
  email: string;
  name: string;
  unreadCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.push("/admin/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function isActive(item: NavItem) {
    return item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  const allItems = sections.flatMap((section) => section.items);

  const brand = (
    <Link href="/admin" className="group flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-teal-700 shadow-[0_10px_30px_-12px_rgba(16,185,129,0.9)] transition group-hover:opacity-95">
        <Bot className="h-5 w-5 text-white" aria-hidden="true" />
      </span>
      <span className="flex items-center gap-2 text-lg font-semibold tracking-tight text-white">
        Amigo <span className="brand-gradient-text">Admin</span>
      </span>
    </Link>
  );

  return (
    <>
      <div className="app-header sticky top-0 z-40 border-b border-white/[0.07] backdrop-blur-xl lg:hidden">
        <header className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          {brand}
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-xs font-semibold text-white">
              {initials(name, email)}
            </span>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-300 transition hover:border-emerald-500/40 hover:text-white disabled:opacity-60"
            >
              {signingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>
        <nav
          aria-label="Admin navigation"
          className="brand-scroll -mx-1 flex gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6"
        >
          {allItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            const showBadge = item.href === "/admin/notifications" && unreadCount > 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? "border-emerald-500/40 bg-emerald-500/15 text-white"
                    : "border-white/10 text-zinc-400 hover:border-emerald-500/30 hover:text-white"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? "text-emerald-300" : ""}`} />
                {item.label}
                {showBadge ? (
                  <span className="app-on-brand inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-emerald-700 px-1 py-0.5 text-[10px] font-semibold leading-none text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-[268px] flex-col border-r border-white/[0.07] px-4 py-5 backdrop-blur-xl lg:flex">
        <div className="px-2">{brand}</div>

        <nav
          aria-label="Admin navigation"
          className="brand-scroll mt-7 flex flex-1 flex-col gap-6 overflow-y-auto pr-1"
        >
          {sections.map((section, index) => (
            <div key={section.heading ?? `section-${index}`} className="flex flex-col gap-1">
              {section.heading ? (
                <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                  {section.heading}
                </p>
              ) : null}
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                const showBadge = item.href === "/admin/notifications" && unreadCount > 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${
                      active
                        ? "border-emerald-500/30 bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-teal-500/[0.08] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                        : "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-zinc-100"
                    }`}
                  >
                    {active ? (
                      <span
                        className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-emerald-400 to-teal-400"
                        aria-hidden="true"
                      />
                    ) : null}
                    <Icon
                      className={`h-4 w-4 shrink-0 transition ${
                        active ? "text-emerald-200" : "group-hover:text-emerald-300"
                      }`}
                    />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {showBadge ? (
                      <span className="app-on-brand inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5">
          <span className="text-xs font-medium text-zinc-400">Theme</span>
          <ThemeToggle />
        </div>

        <div className="mt-3 rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.14] via-white/[0.03] to-teal-500/[0.08] p-3.5">
          <p className="brand-eyebrow text-[10px]">Admin access</p>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            You&apos;re viewing the internal operations panel. Changes take effect immediately.
          </p>
        </div>

        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/20 text-xs font-semibold text-white">
            {initials(name, email)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{name?.trim() || "Admin"}</p>
            <p className="truncate text-xs text-zinc-500">{email}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-300 transition hover:border-emerald-500/40 hover:text-white disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
