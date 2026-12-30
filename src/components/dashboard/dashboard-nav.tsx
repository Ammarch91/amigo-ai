"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  BarChart3,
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
        { href: "/dashboard/support", label: "Support", icon: LifeBuoy },
        { href: "/dashboard/settings", label: "Account settings", icon: Settings },
      ],
    },
  ];

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <nav
      aria-label="Dashboard navigation"
      className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-5 lg:overflow-visible lg:pb-0"
    >
      {sections.map((section, index) => (
        <div
          key={section.heading ?? `section-${index}`}
          className="flex shrink-0 gap-2 lg:flex-col lg:gap-1"
        >
          {section.heading ? (
            <p className="hidden px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 lg:block">
              {section.heading}
            </p>
          ) : null}
          {section.items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            if (item.locked) {
              return (
                <Link
                  key={item.href}
                  href="/dashboard/plan"
                  title="Upgrade your plan to unlock this feature"
                  className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300"
                >
                  <Icon className="h-4 w-4" /> {item.label}
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-400">
                    <Lock className="h-3 w-3" /> Upgrade
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm transition ${
                  active
                    ? "bg-white/[0.07] font-medium text-white"
                    : "text-zinc-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-violet-300" : ""}`} />
                {item.label}
                {item.badge ? (
                  <span className="ml-auto rounded-full border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-violet-200">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
