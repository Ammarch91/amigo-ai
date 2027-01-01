import Link from "next/link";
import {
  ArrowRight,
  Globe2,
  MessageSquare,
  MousePointerClick,
  Percent,
  UsersRound,
} from "lucide-react";
import type { WidgetAnalytics } from "@/lib/widget-analytics";
import { StatCard } from "@/components/ui-blocks";

export function WidgetAnalyticsPanel({ data }: { data: WidgetAnalytics }) {
  const active = data.rows.filter((row) => row.opens > 0 || row.conversations > 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Bubble opens"
          value={data.totals.opens.toLocaleString()}
          hint={`Launcher clicks in the last ${data.rangeDays} days`}
          icon={<MousePointerClick className="h-4 w-4" aria-hidden="true" />}
          tone="violet"
        />
        <StatCard
          label="Chats started"
          value={data.totals.conversations.toLocaleString()}
          hint="Across every channel"
          icon={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
          tone="fuchsia"
        />
        <StatCard
          label="Leads captured"
          value={data.totals.leads.toLocaleString()}
          hint="From these conversations"
          icon={<UsersRound className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />
        <StatCard
          label="Open → chat"
          value={`${data.totals.openRate}%`}
          hint="Chats started per bubble open"
          icon={<Percent className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
      </div>

      <div className="brand-card p-5">
        <div className="flex items-center gap-2.5">
          <span className="brand-icon-chip h-9 w-9 rounded-xl">
            <MousePointerClick className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-white">Widget funnel</p>
            <p className="text-xs text-zinc-500">
              Only traffic that started from the chat bubble
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          {[
            { label: "Bubble opens", value: data.funnel.opens },
            { label: "Chats", value: data.funnel.chats },
            { label: "Leads", value: data.funnel.leads },
          ].map((step, index) => (
            <div key={step.label} className="flex items-center gap-3">
              {index > 0 ? (
                <ArrowRight className="h-4 w-4 shrink-0 text-zinc-600" aria-hidden="true" />
              ) : null}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-2.5">
                <p className="text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                  {step.label}
                </p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums text-white">
                  {step.value.toLocaleString()}
                </p>
              </div>
            </div>
          ))}
          <p className="text-xs text-zinc-500">
            {data.funnel.opens > 0
              ? `${Math.round((data.funnel.chats / data.funnel.opens) * 100)}% of opens start a chat`
              : "No bubble opens in this range yet"}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="brand-card p-5">
          <p className="text-sm font-semibold text-white">Channels</p>
          <p className="text-xs text-zinc-500">Where conversations and leads came from</p>
          {data.channels.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">No conversations in this range.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.channels.map((channel) => (
                <li
                  key={channel.source}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2"
                >
                  <span className="text-zinc-300">{channel.label}</span>
                  <span className="tabular-nums text-zinc-200">
                    {channel.conversations.toLocaleString()} chats ·{" "}
                    {channel.leads.toLocaleString()} leads
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="brand-card p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <Globe2 className="h-4 w-4 text-violet-300" aria-hidden="true" />
            Top sites
          </p>
          <p className="text-xs text-zinc-500">Domains your widget is embedded on</p>
          {data.hosts.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">No site activity in this range.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.hosts.map((row) => (
                <li
                  key={row.host}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2"
                >
                  <span className="truncate text-zinc-300">{row.host}</span>
                  <span className="shrink-0 tabular-nums text-zinc-200">
                    {row.opens.toLocaleString()} opens · {row.conversations.toLocaleString()} chats
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="brand-card overflow-hidden">
        {active.length === 0 ? (
          <div className="p-6">
            <p className="text-sm font-medium text-white">No widget activity yet</p>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-zinc-400">
              Once the chat bubble is opened on a site where your widget is installed, opens and
              the conversations they turn into show up here.
            </p>
            <Link
              href="/dashboard/workspace"
              className="brand-btn-secondary mt-4 inline-flex text-sm"
            >
              Get your embed snippet
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-white/[0.07] text-left text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                  <th className="px-5 py-3 font-medium">Assistant</th>
                  <th className="px-5 py-3 text-right font-medium">Opens</th>
                  <th className="px-5 py-3 text-right font-medium">Chats</th>
                  <th className="px-5 py-3 text-right font-medium">Leads</th>
                  <th className="px-5 py-3 text-right font-medium">Open → chat</th>
                </tr>
              </thead>
              <tbody>
                {active.map((row) => (
                  <tr
                    key={row.projectId}
                    className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-white">{row.assistantName || row.title}</p>
                      <p className="text-xs text-zinc-500">{row.title}</p>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-zinc-200">
                      {row.opens.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-zinc-200">
                      {row.conversations.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-zinc-200">
                      {row.leads.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-zinc-200">
                      {row.openRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
