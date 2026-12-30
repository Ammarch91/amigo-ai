import Link from "next/link";
import { redirect } from "next/navigation";
import { Bot, LayoutDashboard, FolderKanban, Inbox, MessagesSquare, CreditCard, Receipt, Repeat, LifeBuoy, Settings, Sparkles, Palette, BadgeCheck, Lock } from "lucide-react";
import { getSession } from "@/lib/session";
import { SignOutButton } from "@/components/dashboard/sign-out-button";
import { getUserPlan, hasPlanFeature, type PlanFeatureKey } from "@/lib/plans";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** Item is shown but locked (with an upgrade hint) unless the plan includes any of these features. */
  feature?: PlanFeatureKey[];
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const plan = await getUserPlan(session.user.id);

  const nav: NavItem[] = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/dashboard/plan", label: plan.hasAccess ? "My plan" : "Upgrade", icon: BadgeCheck },
    { href: "/dashboard/projects", label: "My assistants", icon: FolderKanban },
    { href: "/dashboard/templates", label: "Templates", icon: Sparkles },
    { href: "/dashboard/workspace", label: "Branding", icon: Palette, feature: ["whiteLabel", "customDomain"] },
    { href: "/dashboard/leads", label: "Leads", icon: Inbox },
    { href: "/dashboard/conversations", label: "Conversations", icon: MessagesSquare },
    { href: "/dashboard/payments", label: "My payments", icon: CreditCard },
    { href: "/dashboard/invoices", label: "My invoices", icon: Receipt },
    { href: "/dashboard/subscriptions", label: "Subscriptions", icon: Repeat },
    { href: "/dashboard/payment-method", label: "Payment method", icon: CreditCard },
    { href: "/dashboard/support", label: "Support", icon: LifeBuoy },
    { href: "/dashboard/settings", label: "Account settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#05040a]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05040a]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600">
              <Bot className="h-5 w-5 text-white" />
            </span>
            <span className="text-lg font-semibold text-white">
              Amigo <span className="brand-gradient-text">AI</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/plan"
              className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 transition hover:border-violet-500/40 hover:text-white sm:inline-flex"
              title="View your plan"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  plan.hasAccess ? "bg-emerald-400" : "bg-zinc-500"
                }`}
                aria-hidden="true"
              />
              {plan.hasAccess ? plan.planName : "No active plan"}
            </Link>
            <span className="hidden text-sm text-zinc-400 sm:inline">{session.user.email}</span>
            <SignOutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
          <aside>
            <nav className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
              {nav.map((item) => {
                const Icon = item.icon;
                const locked = item.feature
                  ? !item.feature.some((feature) => hasPlanFeature(plan, feature))
                  : false;
                if (locked) {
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
                    className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white"
                  >
                    <Icon className="h-4 w-4" /> {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
