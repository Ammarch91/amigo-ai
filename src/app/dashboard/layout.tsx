import Link from "next/link";
import { redirect } from "next/navigation";
import { Bot } from "lucide-react";
import { getSession } from "@/lib/session";
import { SignOutButton } from "@/components/dashboard/sign-out-button";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const plan = await getUserPlan(session.user.id);
  const brandingLocked =
    !hasPlanFeature(plan, "whiteLabel") && !hasPlanFeature(plan, "customDomain");
  const analyticsLocked = !hasPlanFeature(plan, "advancedAnalytics");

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
            <DashboardNav
              brandingLocked={brandingLocked}
              analyticsLocked={analyticsLocked}
              planHasAccess={plan.hasAccess}
            />
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
