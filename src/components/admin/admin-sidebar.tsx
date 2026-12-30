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
  LogOut,
  Menu,
  Receipt,
  Repeat,
  Settings,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

const sections = [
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
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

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
  const [open, setOpen] = useState(false);

  async function signOut() {
    await authClient.signOut();
    router.push("/admin/login");
    router.refresh();
  }

  const content = (
    <>
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link href="/admin" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600">
            <Bot className="h-4 w-4 text-white" />
          </span>
          <span className="text-sm font-semibold text-white">
            Amigo <span className="brand-gradient-text">Admin</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-zinc-400 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-5 overflow-y-auto p-3">
        {sections.map((section, index) => (
          <div key={section.heading ?? `section-${index}`} className="space-y-1">
            {section.heading ? (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                {section.heading}
              </p>
            ) : null}
            {section.items.map((item) => {
              const Icon = item.icon;
              const active =
                "exact" in item && item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const showBadge = item.href === "/admin/notifications" && unreadCount > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition ${
                    active
                      ? "bg-violet-500/15 text-white"
                      : "text-zinc-400 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-violet-300" : ""}`} /> {item.label}
                  {showBadge && (
                    <span className="ml-auto inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-violet-500 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[10px] font-semibold uppercase text-white">
            {name.slice(0, 2)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-zinc-300">{name}</p>
            <p className="truncate">{email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="mt-3 flex w-full items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 transition hover:bg-white/5"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </>
  );

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-white/10 bg-[#0b0913] px-4 lg:hidden">
        <Link href="/admin" className="text-sm font-semibold text-white">Amigo Admin</Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg border border-white/10 p-2 text-zinc-300"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 flex-col border-r border-white/10 bg-[#0b0913] lg:flex">
        {content}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-white/10 bg-[#0b0913]">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
