import Link from "next/link";
import { ArrowRight, MessageSquare, MousePointerClick, Percent, UsersRound } from "lucide-react";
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
