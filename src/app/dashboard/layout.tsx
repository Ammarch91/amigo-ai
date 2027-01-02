import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bot, Sparkles } from "lucide-react";
import { connection } from "next/server";
import { getSession } from "@/lib/session";
import { getMaintenanceSettings } from "@/lib/settings";
import { SignOutButton } from "@/components/dashboard/sign-out-button";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/dashboard/notification-bell";

function initials(name: string | null | undefined, email: string) {
  const source = name?.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const maintenance = await getMaintenanceSettings();
  if (maintenance.enabled) redirect("/maintenance");

  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const plan = await getUserPlan(session.user.id);
  const brandingLocked =
    !hasPlanFeature(plan, "whiteLabel") && !hasPlanFeature(plan, "customDomain");
  const analyticsLocked = !hasPlanFeature(plan, "advancedAnalytics");
  const userInitials = initials(session.user.name, session.user.email);
  const planLabel = plan.hasAccess ? plan.planName : "No active plan";
  const planHint = !plan.hasAccess
    ? "Start a free trial to publish assistants."
    : plan.status === "trialing"
      ? "Free trial active"
      : plan.limits.maxAssistants === null
        ? "Unlimited assistants on your plan"
        : `${plan.limits.maxAssistants} published assistant${plan.limits.maxAssistants === 1 ? "" : "s"} included`;

  const brand = (
    <Link href="/dashboard" className="group flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-700 shadow-[0_10px_30px_-12px_rgba(249,115,22,0.9)] transition group-hover:opacity-95">
        <Bot className="h-5 w-5 text-white" aria-hidden="true" />
      </span>
      <span className="text-lg font-semibold tracking-tight text-white">
        Amigo <span className="brand-gradient-text">AI</span>
      </span>
    </Link>
  );

  return (
    <div data-theme-scope="app" className="brand-shell relative min-h-screen overflow-x-clip">
      <div
        className="brand-grid pointer-events-none fixed inset-0 opacity-[0.16] [mask-image:radial-gradient(ellipse_at_top,black,transparent_65%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -left-40 top-1/3 h-96 w-96 rounded-full bg-orange-700/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-screen w-full max-w-[1600px]">
        <aside className="relative z-50 hidden w-[268px] shrink-0 lg:block">
          <div className="app-sidebar sticky top-0 flex h-screen flex-col border-r border-white/[0.07] px-4 py-5 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2 px-2">
              {brand}
              <NotificationBell align="left" />
            </div>

            <div className="brand-scroll mt-7 flex-1 overflow-y-auto pr-1">
              <DashboardNav
                brandingLocked={brandingLocked}
                analyticsLocked={analyticsLocked}
                planHasAccess={plan.hasAccess}
              />
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5">
              <span className="text-xs font-medium text-zinc-400">Theme</span>
              <ThemeToggle />
            </div>

            <div className="mt-3 rounded-2xl border border-orange-500/20 bg-orange-500/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="brand-eyebrow text-[10px]">Your plan</p>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                    plan.hasAccess
                      ? "border-orange-500/30 bg-orange-500/10 text-orange-300"
                      : "border-white/10 bg-white/[0.04] text-zinc-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      plan.hasAccess ? "bg-orange-400" : "bg-zinc-500"
                    }`}
                    aria-hidden="true"
                  />
                  {plan.hasAccess ? plan.status.replace(/_/g, " ") : "Inactive"}
                </span>
              </div>
              <p className="mt-2.5 flex items-center gap-2 text-base font-semibold text-white">
                {planLabel}
                {plan.features.advancedAnalytics ? (
                  <Sparkles className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
                ) : null}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">{planHint}</p>
              <Link
                href="/dashboard/plan"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-orange-200 transition hover:text-white"
              >
                {plan.hasAccess ? "Manage plan" : "Choose a plan"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/20 text-xs font-semibold text-white">
                {userInitials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">
                  {session.user.name?.trim() || "Your account"}
                </p>
                <p className="truncate text-xs text-zinc-500">{session.user.email}</p>
              </div>
              <SignOutButton iconOnly />
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="app-header sticky top-0 z-40 border-b border-white/[0.07] backdrop-blur-xl lg:hidden">
            <header className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
              {brand}
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard/plan"
                  className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 transition hover:border-orange-500/40 hover:text-white sm:inline-flex"
                  title="View your plan"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      plan.hasAccess ? "bg-orange-400" : "bg-zinc-500"
                    }`}
                    aria-hidden="true"
                  />
                  {planLabel}
                </Link>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-xs font-semibold text-white">
                  {userInitials}
                </span>
                <NotificationBell />
                <ThemeToggle />
                <SignOutButton iconOnly />
              </div>
            </header>
            <div className="px-4 pb-3 sm:px-6">
              <DashboardNav
                brandingLocked={brandingLocked}
                analyticsLocked={analyticsLocked}
                planHasAccess={plan.hasAccess}
              />
            </div>
          </div>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
