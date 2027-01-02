import { Check, Minus, Sparkles } from "lucide-react";
import type { PublicPricingPlan } from "@/lib/pricing";

type Cell = { included: boolean; text?: string; hint?: string };

type Row = {
  label: string;
  hint?: string;
  value: (plan: PublicPricingPlan) => Cell;
};

function count(value: number | null, noun: string): Cell {
  return {
    included: value === null || value > 0,
    text: value === null ? "Unlimited" : `${value.toLocaleString()} ${noun}`,
  };
}

function flag(plan: PublicPricingPlan, key: keyof PublicPricingPlan["featureFlags"]): Cell {
  return { included: plan.featureFlags[key] };
}

function rescue(plan: PublicPricingPlan): Cell {
  if (!plan.featureFlags.leadRescue) return { included: false, text: "Not included" };
  return {
    included: true,
    text:
      plan.leadRescueMaxLeads === null
        ? "Unlimited leads"
        : `Up to ${plan.leadRescueMaxLeads.toLocaleString()} leads/mo`,
    hint: "AI emails at 24h, 3 days and 7 days",
  };
}

const ROWS: Row[] = [
  {
    label: "AI assistants",
    hint: "Assistants set to Ready on your projects.",
    value: (plan) => count(plan.maxAssistants, "assistants"),
  },
  {
    label: "Conversations per month",
    hint: "Resets on the 1st of each month.",
    value: (plan) => count(plan.monthlyConversations, "conversations"),
  },
  { label: "Lead capture and email alerts", value: () => ({ included: true }) },
  {
    label: "Lead Rescue email follow-ups",
    hint: "Automatically re-engage leads who shared contact details but never booked.",
    value: rescue,
  },
  {
    label: "Google Calendar booking",
    value: (plan) => flag(plan, "calendarBooking"),
  },
  { label: "Gmail and Google Sheets", value: (plan) => flag(plan, "gmailSheets") },
  {
    label: "Webhooks",
    value: (plan) => {
      const max = plan.maxWebhooks;
      if (max === null) return { included: true, text: "Unlimited" };
      if (max <= 0) return { included: false };
      return { included: true, text: `${max} per project` };
    },
  },
  { label: "Lead export (CSV)", value: (plan) => flag(plan, "leadExport") },
  {
    label: "Advanced analytics and reporting",
    value: (plan) => flag(plan, "advancedAnalytics"),
  },
  { label: "White-label branding", value: (plan) => flag(plan, "whiteLabel") },
  { label: "Custom domain", value: (plan) => flag(plan, "customDomain") },
  {
    label: "Visual workflow builder",
    hint: "Drag-and-drop automation with triggers, conditions, LLM steps, HTTP requests, email alerts, test runs and run history.",
    value: (plan) => flag(plan, "workflows"),
  },
  { label: "Dedicated account manager", value: (plan) => flag(plan, "accountManager") },
];

function CellValue({ cell }: { cell: Cell }) {
  if (!cell.included) {
    return (
      <span className="inline-flex items-center gap-1.5 text-zinc-600">
        <Minus className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Not included</span>
      </span>
    );
  }
  return (
    <span className="inline-flex flex-col gap-1">
      <span className="inline-flex items-center gap-1.5 text-sm text-zinc-200">
        <Check className="h-4 w-4 shrink-0 text-orange-400" aria-hidden="true" />
        {cell.text ?? <span className="sr-only">Included</span>}
      </span>
      {cell.hint ? <span className="text-xs text-zinc-500">{cell.hint}</span> : null}
    </span>
  );
}

export function PlanComparison({ plans }: { plans: PublicPricingPlan[] }) {
  if (plans.length === 0) return null;

  return (
    <div className="brand-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 px-5 py-4 sm:px-6">
        <div>
          <p className="brand-eyebrow">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Feature comparison
          </p>
          <h3 className="mt-1 text-base font-semibold text-white">
            See exactly what each plan includes
          </h3>
        </div>
        <p className="text-xs text-zinc-500">Prices in {plans[0].currency}</p>
      </div>

      <div className="brand-scroll overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/5">
              <th scope="col" className="w-[38%] px-5 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500 sm:px-6">
                Feature
              </th>
              {plans.map((plan) => (
                <th
                  key={plan.id}
                  scope="col"
                  className={`px-4 py-3 text-sm font-semibold ${
                    plan.isFeatured ? "text-white" : "text-zinc-300"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {plan.name}
                    {plan.isFeatured ? (
                      <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-orange-200">
                        Popular
                      </span>
                    ) : null}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row, index) => (
              <tr
                key={row.label}
                className={index % 2 === 1 ? "bg-white/[0.015]" : undefined}
              >
                <th scope="row" className="px-5 py-4 align-top font-normal sm:px-6">
                  <span className="block text-sm text-zinc-200">{row.label}</span>
                  {row.hint ? (
                    <span className="mt-0.5 block text-xs leading-relaxed text-zinc-500">
                      {row.hint}
                    </span>
                  ) : null}
                </th>
                {plans.map((plan) => (
                  <td key={plan.id} className="px-4 py-4 align-top">
                    <CellValue cell={row.value(plan)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
