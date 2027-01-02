"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bell,
  Bot,
  CalendarCheck,
  CreditCard,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MessagesSquare,
  Palette,
  PlugZap,
  Receipt,
  Send,
  Settings,
  Sparkles,
  TrendingUp,
  Wallet,
  Webhook,
} from "lucide-react";

const DESIGN_WIDTH = 1280;
const DESIGN_HEIGHT = 840;

const navSections: {
  heading?: string;
  items: { label: string; icon: typeof LayoutDashboard; active?: boolean }[];
}[] = [
  {
    items: [{ label: "Overview", icon: LayoutDashboard, active: true }],
  },
  {
    heading: "Build",
    items: [
      { label: "My assistants", icon: Bot },
      { label: "Templates", icon: Sparkles },
      { label: "Integrations", icon: PlugZap },
      { label: "Branding", icon: Palette },
    ],
  },
  {
    heading: "Audience",
    items: [
      { label: "Conversations", icon: MessagesSquare },
      { label: "Execution logs", icon: Activity },
      { label: "Leads", icon: Inbox },
      { label: "Lead Rescue", icon: Send },
      { label: "Analytics & reports", icon: BarChart3 },
    ],
  },
  {
    heading: "Billing",
    items: [
      { label: "Plan & usage", icon: BadgeCheck },
      { label: "Invoices", icon: Receipt },
      { label: "Payments", icon: CreditCard },
      { label: "Payment method", icon: Wallet },
    ],
  },
  {
    heading: "Account",
    items: [
      { label: "Notifications", icon: Bell },
      { label: "Support", icon: LifeBuoy },
      { label: "Account settings", icon: Settings },
    ],
  },
];

const tones = {
  orange: "border-orange-500/20 bg-orange-500/10 text-orange-200",
  amber: "border-amber-500/20 bg-amber-500/10 text-amber-200",
  green: "border-green-500/20 bg-green-500/10 text-green-200",
  sky: "border-sky-500/20 bg-sky-500/10 text-sky-200",
} as const;

const primaryStats = [
  {
    label: "Current plan",
    value: "Growth",
    hint: "Active subscription",
    icon: BadgeCheck,
    tone: "orange" as const,
  },
  {
    label: "Published assistants",
    value: "2",
    hint: "of 3 on Growth",
    icon: Bot,
    tone: "amber" as const,
  },
  {
    label: "Conversations",
    value: "1,248",
    hint: "4,312 messages",
    icon: MessagesSquare,
    tone: "sky" as const,
  },
  {
    label: "Leads captured",
    value: "86",
    hint: "Across all assistants",
    icon: Inbox,
    tone: "green" as const,
  },
];

const activityStats = [
  {
    label: "Conversion",
    value: "38%",
    hint: "474 of 1,248 chats",
    icon: TrendingUp,
    tone: "green" as const,
  },
  {
    label: "Bookings",
    value: "24",
    hint: "Confirmed calls",
    icon: CalendarCheck,
    tone: "orange" as const,
  },
  {
    label: "Monthly conversations",
    value: "1,248 / 2,500",
    hint: "Resets on the 1st",
    icon: BarChart3,
    tone: "amber" as const,
  },
  {
    label: "Webhooks",
    value: "5",
    hint: "Per assistant",
    icon: Webhook,
    tone: "amber" as const,
  },
];

const dailyConversations = [64, 72, 58, 81, 77, 94, 88, 101, 96, 112, 104, 91, 108, 102];

const recentConversations = [
  {
    initials: "ST",
    name: "Sophie Turner",
    assistant: "Support Assistant",
    preview: "Do you deliver to Leeds city centre?",
    time: "2 min ago",
    tone: "bg-orange-500/20 text-orange-100",
  },
  {
    initials: "JP",
    name: "James Patel",
    assistant: "Booking Assistant",
    preview: "Can I move my appointment to Friday?",
    time: "14 min ago",
    tone: "bg-sky-500/15 text-sky-200",
  },
  {
    initials: "AB",
    name: "Amelia Brooks",
    assistant: "Sales Assistant",
    preview: "Do you offer a plan for a small team?",
    time: "38 min ago",
    tone: "bg-green-500/15 text-green-200",
  },
  {
    initials: "LH",
    name: "Liam Hughes",
    assistant: "Support Assistant",
    preview: "Thanks, that solved it.",
    time: "1 hr ago",
    tone: "bg-amber-500/15 text-amber-200",
  },
];

function PreviewStat({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof LayoutDashboard;
  tone: keyof typeof tones;
}) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#181818] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[9px] font-medium uppercase tracking-[0.13em] text-zinc-500">{label}</p>
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${tones[tone]}`}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="mt-2 text-[22px] font-semibold leading-none tracking-tight text-white">
        {value}
      </p>
      <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-500">{hint}</p>
    </div>
  );
}

export function DashboardPreview() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const update = () => {
      const width = element.clientWidth;
      if (width > 0) setScale(Math.min(1, width / DESIGN_WIDTH));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const maxDaily = Math.max(...dailyConversations);

  return (
    <div className="relative mx-auto w-full max-w-6xl">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[26rem] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-700/20 blur-[120px]"
      />
      <div className="relative rounded-[28px] border border-white/10 bg-[#0d0d0d] p-1.5 shadow-[0_50px_120px_-45px_rgba(0,0,0,0.95)] sm:p-2">
        <div className="overflow-hidden rounded-[22px] border border-white/[0.07] bg-[#121212]">
          <div
            ref={containerRef}
            role="img"
            aria-label="Preview of the Amigo AI dashboard showing the full sidebar navigation, overview stats, assistant activity, conversations chart and recent conversations with sample data."
            className="relative aspect-[1280/840] w-full overflow-hidden bg-[#121212]"
          >
            <div
              aria-hidden="true"
              className="absolute left-0 top-0 origin-top-left select-none bg-[#121212] text-left"
              style={{
                width: DESIGN_WIDTH,
                height: DESIGN_HEIGHT,
                transform: `scale(${scale})`,
              }}
            >
              <div className="brand-shell flex h-full w-full overflow-hidden">
                <aside className="flex h-full w-[224px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0f0f0f] px-3 py-3">
                  <div className="flex items-center justify-between px-2">
                    <Image
                      src="/brand/amigo-ai-logo.png"
                      alt=""
                      width={1068}
                      height={283}
                      className="h-5 w-auto"
                    />
                    <span className="relative flex h-6 w-6 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-400">
                      <Bell className="h-3 w-3" />
                      <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-orange-500" />
                    </span>
                  </div>

                  <div className="brand-scroll mt-4 flex-1 space-y-3 overflow-hidden">
                    {navSections.map((section, index) => (
                      <div key={section.heading ?? `section-${index}`}>
                        {section.heading ? (
                          <p className="mb-1.5 px-2.5 text-[8px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
                            {section.heading}
                          </p>
                        ) : null}
                        <div className="space-y-0.5">
                          {section.items.map((item) => {
                            const Icon = item.icon;
                            return (
                              <div
                                key={item.label}
                                className={`relative flex items-center gap-2 rounded-lg px-2.5 py-1 text-[10.5px] ${
                                  item.active
                                    ? "border border-orange-500/30 bg-orange-500/10 font-medium text-white"
                                    : "border border-transparent text-zinc-400"
                                }`}
                              >
                                {item.active ? (
                                  <span className="absolute left-0 top-1/2 h-3.5 w-[2px] -translate-y-1/2 rounded-r-full bg-orange-400" />
                                ) : null}
                                <Icon
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    item.active ? "text-orange-200" : "text-zinc-500"
                                  }`}
                                />
                                <span className="truncate">{item.label}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-auto space-y-2">
                    <div className="rounded-xl border border-orange-500/20 bg-orange-500/10 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[8px] font-semibold uppercase tracking-[0.16em] text-orange-200/90">
                          Your plan
                        </p>
                        <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-1.5 py-0.5 text-[8px] font-medium text-orange-200">
                          <span className="h-1 w-1 rounded-full bg-orange-400" />
                          Active
                        </span>
                      </div>
                      <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-white">
                        Growth
                        <Sparkles className="h-3 w-3 text-orange-300" />
                      </p>
                      <p className="mt-0.5 text-[9px] leading-relaxed text-zinc-500">
                        3 published assistants included
                      </p>
                      <p className="mt-2 inline-flex items-center gap-1 text-[9px] font-medium text-orange-200">
                        Manage plan <ArrowRight className="h-2.5 w-2.5" />
                      </p>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
                      <span className="text-[9px] font-medium text-zinc-400">Theme</span>
                      <span className="flex h-4 w-7 items-center justify-end rounded-full bg-orange-700 p-0.5">
                        <span className="h-3 w-3 rounded-full bg-white" />
                      </span>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-500/20 text-[9px] font-semibold text-white">
                        AM
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[10px] font-medium text-white">Alex Morgan</p>
                        <p className="truncate text-[8px] text-zinc-500">alex@brightside.co</p>
                      </div>
                      <LogOut className="h-3 w-3 text-zinc-500" />
                    </div>
                  </div>
                </aside>

                <main className="min-w-0 flex-1 overflow-hidden px-6 py-4">
                  <div className="flex items-end justify-between gap-4 border-b border-white/[0.07] pb-3">
                    <div className="min-w-0">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-orange-300/90">
                        Overview
                      </p>
                      <h3 className="mt-1 text-[20px] font-semibold leading-tight tracking-tight text-white">
                        Welcome back, Alex
                      </h3>
                      <p className="mt-1 text-[11px] text-zinc-400">
                        Build AI assistants, publish them and track conversations — all from your
                        dashboard.
                      </p>
                    </div>
                    <span className="brand-btn-primary shrink-0 px-3 py-2 text-[11px]">
                      New assistant <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-4 gap-3">
                    {primaryStats.map((stat) => (
                      <PreviewStat key={stat.label} {...stat} />
                    ))}
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div>
                      <h4 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Assistant activity
                      </h4>
                      <p className="mt-0.5 text-[10px] text-zinc-500">
                        How your assistants are performing across conversations, leads and bookings.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-orange-300">
                      View conversations <ArrowRight className="h-2.5 w-2.5" />
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-4 gap-3">
                    {activityStats.map((stat) => (
                      <PreviewStat key={stat.label} {...stat} />
                    ))}
                  </div>

                  <div className="mt-3 grid grid-cols-[1.2fr_1fr] gap-3">
                    <div className="rounded-xl border border-white/[0.08] bg-[#181818] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">
                            Conversations · Last 14 days
                          </p>
                          <p className="mt-1 text-[10px] text-zinc-500">Daily chat volume</p>
                        </div>
                        <span className="rounded-full border border-orange-500/20 bg-orange-500/10 px-2 py-0.5 text-[9px] font-medium text-orange-200">
                          1,248 in 14 days
                        </span>
                      </div>
                      <div className="mt-4 flex h-[104px] items-end gap-1.5">
                        {dailyConversations.map((count, index) => (
                          <div key={index} className="flex h-full flex-1 items-end">
                            <div
                              className="w-full rounded-t-[4px] bg-orange-500"
                              style={{
                                height: `${Math.max(10, Math.round((count / maxDaily) * 100))}%`,
                              }}
                            />
                          </div>
                        ))}
                      </div>
                      <div className="mt-1.5 flex justify-between text-[9px] text-zinc-600">
                        <span>19 Dec</span>
                        <span>1 Jan</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-[#181818] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">
                          Recent conversations
                        </p>
                        <span className="text-[9px] text-orange-300">View all</span>
                      </div>
                      <div className="mt-2 divide-y divide-white/[0.06]">
                        {recentConversations.map((conversation) => (
                          <div key={conversation.name} className="flex items-start gap-2.5 py-2">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[8px] font-semibold ${conversation.tone}`}
                            >
                              {conversation.initials}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-[10px] text-zinc-100">
                                  {conversation.name}
                                  <span className="text-zinc-500"> · {conversation.assistant}</span>
                                </p>
                                <span className="shrink-0 text-[8px] text-zinc-500">
                                  {conversation.time}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-[9px] text-zinc-500">
                                {conversation.preview}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div>
                      <h4 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Your assistants
                      </h4>
                      <p className="mt-0.5 text-[10px] text-zinc-500">
                        Jump back into any assistant to edit its knowledge, integrations or public
                        link.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-orange-300">
                      View all <ArrowRight className="h-2.5 w-2.5" />
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-3">
                    {[
                      {
                        name: "Brightside Support",
                        description:
                          "Answers product, delivery and order questions from your knowledge base.",
                        icon: Bot,
                      },
                      {
                        name: "Brightside Bookings",
                        description:
                          "Qualifies leads and books appointments straight into your calendar.",
                        icon: CalendarCheck,
                      },
                    ].map((assistant) => {
                      const Icon = assistant.icon;
                      return (
                        <div
                          key={assistant.name}
                          className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#181818] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-orange-500/25 bg-orange-500/10 text-orange-200">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate text-[11px] font-medium text-white">
                                {assistant.name}
                              </p>
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-1.5 py-0.5 text-[8px] font-medium text-orange-200">
                                <span className="h-1 w-1 rounded-full bg-orange-400" />
                                Active
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-1 text-[9px] leading-relaxed text-zinc-500">
                              {assistant.description}
                            </p>
                            <p className="mt-2 inline-flex items-center gap-1 text-[9px] font-medium text-orange-300">
                              Open assistant <ArrowRight className="h-2.5 w-2.5" />
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </main>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
