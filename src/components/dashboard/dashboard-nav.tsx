"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  BarChart3,
  Bell,
  Bot,
  CreditCard,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  MessagesSquare,
  Palette,
  PlugZap,
  Receipt,
  Send,
  Settings,
  Sparkles,
  Wallet,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  locked?: boolean;
  badge?: string;
};

type NavSection = {
  heading?: string;
  items: NavItem[];
};

function sectionLabel(heading: string) {
  return (
    <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
      {heading}
    </p>
  );
}

export function DashboardNav({
  brandingLocked,
  analyticsLocked,
  planHasAccess,
}: {
  brandingLocked: boolean;
  analyticsLocked: boolean;
  planHasAccess: boolean;
}) {
  const pathname = usePathname();

  const sections: NavSection[] = [
    {
      items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }],
    },
    {
      heading: "Build",
      items: [
        { href: "/dashboard/projects", label: "My assistants", icon: Bot },
        { href: "/dashboard/templates", label: "Templates", icon: Sparkles },
        { href: "/dashboard/integrations", label: "Integrations", icon: PlugZap },
        {
          href: "/dashboard/workspace",
          label: "Branding",
          icon: Palette,
          locked: brandingLocked,
        },
      ],
    },
    {
      heading: "Audience",
      items: [
        { href: "/dashboard/conversations", label: "Conversations", icon: MessagesSquare },
        { href: "/dashboard/leads", label: "Leads", icon: Inbox },
        { href: "/dashboard/lead-rescue", label: "Lead Rescue", icon: Send },
        {
          href: "/dashboard/analytics",
          label: "Analytics & reports",
          icon: BarChart3,
          locked: analyticsLocked,
        },
      ],
    },
    {
      heading: "Billing",
      items: [
        {
          href: "/dashboard/plan",
          label: "Plan & usage",
          icon: BadgeCheck,
          badge: planHasAccess ? undefined : "Upgrade",
        },
        { href: "/dashboard/invoices", label: "Invoices", icon: Receipt },
        { href: "/dashboard/payments", label: "Payments", icon: CreditCard },
        { href: "/dashboard/payment-method", label: "Payment method", icon: Wallet },
      ],
    },
    {
      heading: "Account",
      items: [
        { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
        { href: "/dashboard/support", label: "Support", icon: LifeBuoy },
        { href: "/dashboard/settings", label: "Account settings", icon: Settings },
      ],
    },
  ];

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const allItems = sections.flatMap((section) => section.items);

  return (
    <>
      <nav
        aria-label="Dashboard navigation"
        className="brand-scroll -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden"
      >
        {allItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);

          if (item.locked) {
            return (
              <Link
                key={item.href}
                href="/dashboard/plan"
                title="Upgrade your plan to unlock this feature"
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-white/10 px-3.5 py-2 text-xs font-medium text-zinc-500 transition hover:border-emerald-500/30 hover:text-zinc-300"
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
                <Lock className="h-3 w-3" />
              </Link>
            );
          }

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
            </Link>
          );
        })}
      </nav>

      <nav aria-label="Dashboard navigation" className="hidden flex-col gap-6 lg:flex">
        {sections.map((section, index) => (
          <div key={section.heading ?? `section-${index}`} className="flex flex-col gap-1">
            {section.heading ? sectionLabel(section.heading) : null}
            {section.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);

              if (item.locked) {
                return (
                  <Link
                    key={item.href}
                    href="/dashboard/plan"
                    title="Upgrade your plan to unlock this feature"
                    className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-500 transition hover:bg-white/[0.04] hover:text-zinc-300"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      <Lock className="h-2.5 w-2.5" /> Scale
                    </span>
                  </Link>
                );
              }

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
                  {item.badge ? (
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-200">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </>
  );
}
