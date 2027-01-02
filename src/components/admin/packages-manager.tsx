"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, PackagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui-blocks";

type Plan = {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  setupPriceCents: number;
  monthlyPriceCents: number;
  yearlyPriceCents: number;
  currency: string;
  features: string[];
  maxAssistants: number | null;
  monthlyConversations: number | null;
  maxWebhooks: number | null;
  maxWorkflows: number | null;
  maxWorkflowNodes: number | null;
  monthlyWorkflowRuns: number | null;
  analyticsWindowDays: number | null;
  monthlyReportEmails: number | null;
  maxCustomDomains: number | null;
  featureLeadExport: boolean;
  featureCalendarBooking: boolean;
  featureGmailSheets: boolean;
  featureWebhooks: boolean;
  featureWhiteLabel: boolean;
  featureCustomDomain: boolean;
  featureAdvancedAnalytics: boolean;
  featureAccountManager: boolean;
  featureWorkflows: boolean;
  featureWorkflowLlm: boolean;
  featureLeadRescue: boolean;
  leadRescueMaxLeads: number | null;
  deliveryDays: number | null;
  isPublished: boolean;
  isFeatured: boolean;
  sortOrder: number;
};

type FormState = {
  name: string;
  slug: string;
  tagline: string;
  description: string;
  setupPrice: string;
  monthlyPrice: string;
  yearlyPrice: string;
  currency: string;
  features: string;
  maxAssistants: string;
  monthlyConversations: string;
  maxWebhooks: string;
  maxWorkflows: string;
  maxWorkflowNodes: string;
  monthlyWorkflowRuns: string;
  analyticsWindowDays: string;
  monthlyReportEmails: string;
  maxCustomDomains: string;
  featureLeadExport: boolean;
  featureCalendarBooking: boolean;
  featureGmailSheets: boolean;
  featureWebhooks: boolean;
  featureWhiteLabel: boolean;
  featureCustomDomain: boolean;
  featureAdvancedAnalytics: boolean;
  featureAccountManager: boolean;
  featureWorkflows: boolean;
  featureWorkflowLlm: boolean;
  featureLeadRescue: boolean;
  leadRescueMaxLeads: string;
  deliveryDays: string;
  isPublished: boolean;
  isFeatured: boolean;
  sortOrder: string;
};

const empty: FormState = {
  name: "",
  slug: "",
  tagline: "",
  description: "",
  setupPrice: "0",
  monthlyPrice: "0",
  yearlyPrice: "0",
  currency: "USD",
  features: "",
  maxAssistants: "",
  monthlyConversations: "",
  maxWebhooks: "",
  maxWorkflows: "",
  maxWorkflowNodes: "",
  monthlyWorkflowRuns: "",
  analyticsWindowDays: "",
  monthlyReportEmails: "",
  maxCustomDomains: "",
  featureLeadExport: false,
  featureCalendarBooking: false,
  featureGmailSheets: false,
  featureWebhooks: false,
  featureWhiteLabel: false,
  featureCustomDomain: false,
  featureAdvancedAnalytics: false,
  featureAccountManager: false,
  featureWorkflows: false,
  featureWorkflowLlm: false,
  featureLeadRescue: false,
  leadRescueMaxLeads: "",
  deliveryDays: "",
  isPublished: true,
  isFeatured: false,
  sortOrder: "0",
};

function centsToDollars(cents: number) {
  return String(cents / 100);
}

function linesToArray(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function PackagesManager({ packages }: { packages: Plan[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(empty);

  useEffect(() => {
    if (!editing) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setEditing(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [editing]);

  function open(plan: Plan | "new") {
    setEditing(plan);
    setError(null);
    if (plan === "new") {
      setForm({ ...empty, sortOrder: String(packages.length * 10) });
    } else {
      setForm({
        name: plan.name,
        slug: plan.slug,
        tagline: plan.tagline,
        description: plan.description,
        setupPrice: centsToDollars(plan.setupPriceCents),
        monthlyPrice: centsToDollars(plan.monthlyPriceCents),
        yearlyPrice: centsToDollars(plan.yearlyPriceCents),
        currency: plan.currency,
        features: plan.features.join("\n"),
        maxAssistants: plan.maxAssistants === null ? "" : String(plan.maxAssistants),
        monthlyConversations:
          plan.monthlyConversations === null ? "" : String(plan.monthlyConversations),
        maxWebhooks: plan.maxWebhooks === null ? "" : String(plan.maxWebhooks),
        maxWorkflows: plan.maxWorkflows === null ? "" : String(plan.maxWorkflows),
        maxWorkflowNodes:
          plan.maxWorkflowNodes === null ? "" : String(plan.maxWorkflowNodes),
        monthlyWorkflowRuns:
          plan.monthlyWorkflowRuns === null ? "" : String(plan.monthlyWorkflowRuns),
        analyticsWindowDays:
          plan.analyticsWindowDays === null ? "" : String(plan.analyticsWindowDays),
        monthlyReportEmails:
          plan.monthlyReportEmails === null ? "" : String(plan.monthlyReportEmails),
        maxCustomDomains:
          plan.maxCustomDomains === null ? "" : String(plan.maxCustomDomains),
        featureLeadExport: plan.featureLeadExport,
        featureCalendarBooking: plan.featureCalendarBooking,
        featureGmailSheets: plan.featureGmailSheets,
        featureWebhooks: plan.featureWebhooks,
        featureWhiteLabel: plan.featureWhiteLabel,
        featureCustomDomain: plan.featureCustomDomain,
        featureAdvancedAnalytics: plan.featureAdvancedAnalytics,
        featureAccountManager: plan.featureAccountManager,
        featureWorkflows: plan.featureWorkflows,
        featureWorkflowLlm: plan.featureWorkflowLlm,
        featureLeadRescue: plan.featureLeadRescue,
        leadRescueMaxLeads:
          plan.leadRescueMaxLeads === null ? "" : String(plan.leadRescueMaxLeads),
        deliveryDays: plan.deliveryDays ? String(plan.deliveryDays) : "",
        isPublished: plan.isPublished,
        isFeatured: plan.isFeatured,
        sortOrder: String(plan.sortOrder),
      });
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const payload = {
        name: form.name,
        slug: form.slug,
        tagline: form.tagline,
        description: form.description,
        setupPriceCents: Math.round((Number(form.setupPrice) || 0) * 100),
        monthlyPriceCents: Math.round((Number(form.monthlyPrice) || 0) * 100),
        yearlyPriceCents: Math.round((Number(form.yearlyPrice) || 0) * 100),
        currency: form.currency.toUpperCase(),
        features: linesToArray(form.features),
        maxAssistants: form.maxAssistants.trim() === "" ? null : Number(form.maxAssistants),
        monthlyConversations:
          form.monthlyConversations.trim() === "" ? null : Number(form.monthlyConversations),
        maxWebhooks: form.maxWebhooks.trim() === "" ? null : Number(form.maxWebhooks),
        maxWorkflows: form.maxWorkflows.trim() === "" ? null : Number(form.maxWorkflows),
        maxWorkflowNodes:
          form.maxWorkflowNodes.trim() === "" ? null : Number(form.maxWorkflowNodes),
        monthlyWorkflowRuns:
          form.monthlyWorkflowRuns.trim() === "" ? null : Number(form.monthlyWorkflowRuns),
        analyticsWindowDays:
          form.analyticsWindowDays.trim() === "" ? null : Number(form.analyticsWindowDays),
        monthlyReportEmails:
          form.monthlyReportEmails.trim() === "" ? null : Number(form.monthlyReportEmails),
        maxCustomDomains:
          form.maxCustomDomains.trim() === "" ? null : Number(form.maxCustomDomains),
        featureLeadExport: form.featureLeadExport,
        featureCalendarBooking: form.featureCalendarBooking,
        featureGmailSheets: form.featureGmailSheets,
        featureWebhooks: form.featureWebhooks,
        featureWhiteLabel: form.featureWhiteLabel,
        featureCustomDomain: form.featureCustomDomain,
        featureAdvancedAnalytics: form.featureAdvancedAnalytics,
        featureAccountManager: form.featureAccountManager,
        featureWorkflows: form.featureWorkflows,
        featureWorkflowLlm: form.featureWorkflowLlm,
        featureLeadRescue: form.featureLeadRescue,
        leadRescueMaxLeads:
          form.leadRescueMaxLeads.trim() === "" ? null : Number(form.leadRescueMaxLeads),
        deliveryDays: form.deliveryDays ? Number(form.deliveryDays) : null,
        isPublished: form.isPublished,
        isFeatured: form.isFeatured,
        sortOrder: Number(form.sortOrder) || 0,
      };
      const res = await fetch("/api/admin/packages", {
        method: editing === "new" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing === "new" ? payload : { id: (editing as Plan).id, ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save plan.");
      toast.success(editing === "new" ? "Plan created" : "Plan updated");
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save plan.");
    } finally {
      setPending(false);
    }
  }

  async function archive(plan: Plan) {
    const confirmed = await confirm({
      title: `Archive "${plan.name}"?`,
      description: "This plan will be hidden from the public pricing page.",
      confirmLabel: "Archive plan",
      tone: "danger",
    });
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/admin/packages?id=${plan.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not archive plan.");
      toast.success("Plan archived");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not archive plan.");
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-relaxed text-zinc-500">
          The public pricing section shows the first three published plans, ordered by
          sort order.
        </p>
        <button type="button" onClick={() => open("new")} className="brand-btn-primary">
          <Plus className="h-4 w-4" /> Add plan
        </button>
      </div>

      {editing && (
        <div
          className="brand-scroll fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={editing === "new" ? "New pricing plan" : `Edit ${(editing as Plan).name}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditing(null);
          }}
        >
          <div className="brand-panel my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
              <div className="flex items-center gap-3">
                <span className="brand-icon-chip h-9 w-9 rounded-xl">
                  <PackagePlus className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-base font-semibold text-white">
                  {editing === "new" ? "New pricing plan" : `Edit ${(editing as Plan).name}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close dialog"
                className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:border-orange-500/40 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={save} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
                <Field label="Slug" value={form.slug} onChange={(v) => setForm({ ...form, slug: v })} required placeholder="growth" />
                <div className="sm:col-span-2">
                  <Field label="Tagline" value={form.tagline} onChange={(v) => setForm({ ...form, tagline: v })} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="pk-desc" className="mb-1.5 block text-sm text-zinc-300">Description</label>
                  <textarea id="pk-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="brand-input" />
                </div>
                <Field label="Monthly price (USD)" value={form.monthlyPrice} onChange={(v) => setForm({ ...form, monthlyPrice: v })} type="number" required />
                <Field label="Yearly price (USD)" value={form.yearlyPrice} onChange={(v) => setForm({ ...form, yearlyPrice: v })} type="number" required />
                <Field label="Setup price (USD)" value={form.setupPrice} onChange={(v) => setForm({ ...form, setupPrice: v })} type="number" />
                <Field label="Currency" value={form.currency} onChange={(v) => setForm({ ...form, currency: v })} />
                <Field label="Delivery days" value={form.deliveryDays} onChange={(v) => setForm({ ...form, deliveryDays: v })} type="number" />
                <Field label="Sort order" type="number" value={form.sortOrder} onChange={(v) => setForm({ ...form, sortOrder: v })} />
                <div className="sm:col-span-2">
                  <label htmlFor="pk-features" className="mb-1.5 block text-sm text-zinc-300">Features (one per line)</label>
                  <textarea id="pk-features" rows={5} value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} className="brand-input" />
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-sm font-medium text-white">Plan limits</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Leave a limit blank for unlimited. Changes apply to existing subscriptions on this plan right away.
                </p>
                <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Max published assistants" value={form.maxAssistants} onChange={(v) => setForm({ ...form, maxAssistants: v })} type="number" placeholder="Unlimited" />
                  <Field label="Conversations per month" value={form.monthlyConversations} onChange={(v) => setForm({ ...form, monthlyConversations: v })} type="number" placeholder="Unlimited" />
                  <Field label="Webhooks per project" value={form.maxWebhooks} onChange={(v) => setForm({ ...form, maxWebhooks: v })} type="number" placeholder="Unlimited" />
                  <Field label="Lead Rescue leads / month" value={form.leadRescueMaxLeads} onChange={(v) => setForm({ ...form, leadRescueMaxLeads: v })} type="number" placeholder="Unlimited" />
                  <Field label="Max workflows" value={form.maxWorkflows} onChange={(v) => setForm({ ...form, maxWorkflows: v })} type="number" placeholder="Unlimited" />
                  <Field label="Max nodes per workflow" value={form.maxWorkflowNodes} onChange={(v) => setForm({ ...form, maxWorkflowNodes: v })} type="number" placeholder="Unlimited" />
                  <Field label="Workflow runs / month" value={form.monthlyWorkflowRuns} onChange={(v) => setForm({ ...form, monthlyWorkflowRuns: v })} type="number" placeholder="Unlimited" />
                  <Field label="Analytics window (days)" value={form.analyticsWindowDays} onChange={(v) => setForm({ ...form, analyticsWindowDays: v })} type="number" placeholder="Unlimited" />
                  <Field label="Emailed reports / month" value={form.monthlyReportEmails} onChange={(v) => setForm({ ...form, monthlyReportEmails: v })} type="number" placeholder="Unlimited" />
                  <Field label="Max custom domains" value={form.maxCustomDomains} onChange={(v) => setForm({ ...form, maxCustomDomains: v })} type="number" placeholder="Unlimited" />
                </div>
                <p className="mt-4 text-sm font-medium text-white">Included features</p>
                <div className="mt-2 grid gap-2.5 text-sm text-zinc-300 sm:grid-cols-2">
                  {FEATURE_FIELDS.map((feature) => (
                    <label key={feature.key} className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={form[feature.key]}
                        onChange={(e) => setForm({ ...form, [feature.key]: e.target.checked })}
                        className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-orange-500"
                      />
                      {feature.label}
                    </label>
                  ))}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-zinc-500">
                Monthly and yearly prices are shown separately on the pricing cards. Both
                cycles bill automatically through Stripe.
              </p>
              <div className="flex flex-wrap gap-5 text-sm text-zinc-300">
                <label className="flex items-center gap-2.5">
                  <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-orange-500" />
                  Published
                </label>
                <label className="flex items-center gap-2.5">
                  <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-orange-500" />
                  Featured
                </label>
              </div>
              {error && (
                <p className="rounded-xl border border-red-500/25 bg-red-500/[0.06] px-3.5 py-2.5 text-sm text-red-300">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
                <button type="button" onClick={() => setEditing(null)} className="brand-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={pending} className="brand-btn-primary">
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {packages.length === 0 && (
        <EmptyState
          title="No plans yet"
          description="Add a plan to publish it on the pricing page."
          icon={<PackagePlus className="h-5 w-5" aria-hidden="true" />}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {packages.map((plan) => (
          <div
            key={plan.id}
            className="brand-card group flex h-full flex-col justify-between gap-4 p-5 transition duration-300 hover:-translate-y-0.5 hover:border-orange-500/30"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-white">{plan.name}</p>
                {plan.isFeatured && (
                  <span className="rounded-full border border-orange-400/30 bg-orange-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-orange-300">
                    featured
                  </span>
                )}
              </div>
              <p className="mt-1 break-words text-xs text-zinc-500">
                {plan.slug} · {formatMoney(plan.monthlyPriceCents, plan.currency)}/mo ·{" "}
                {formatMoney(plan.yearlyPriceCents, plan.currency)}/yr
                {plan.setupPriceCents > 0
                  ? ` · ${formatMoney(plan.setupPriceCents, plan.currency)} setup`
                  : ""}
              </p>
              <p className="mt-2 max-w-xl text-sm text-zinc-400">
                {plan.description || plan.tagline}
              </p>
              <p className="mt-2 text-xs text-zinc-500">
                {plan.maxAssistants === null ? "Unlimited" : plan.maxAssistants} assistant
                {plan.maxAssistants === 1 ? "" : "s"} ·{" "}
                {plan.monthlyConversations === null
                  ? "Unlimited"
                  : plan.monthlyConversations.toLocaleString()}{" "}
                conversations/mo ·{" "}
                {plan.maxWebhooks === null ? "Unlimited" : plan.maxWebhooks} webhooks
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  plan.isPublished
                    ? "border-orange-500/30 bg-orange-500/15 text-orange-300"
                    : "border-zinc-500/30 bg-zinc-500/15 text-zinc-300"
                }`}
              >
                {plan.isPublished ? "published" : "draft"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => open(plan)}
                  className="rounded-lg border border-white/10 p-2 text-zinc-300 transition hover:border-orange-500/40 hover:bg-orange-500/10 hover:text-white"
                  aria-label={`Edit ${plan.name}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                {plan.isPublished && (
                  <button
                    type="button"
                    onClick={() => archive(plan)}
                    className="rounded-lg border border-red-500/30 p-2 text-red-300 transition hover:bg-red-500/10"
                    aria-label={`Archive ${plan.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const FEATURE_FIELDS: {
  key:
    | "featureLeadExport"
    | "featureCalendarBooking"
    | "featureGmailSheets"
    | "featureWebhooks"
    | "featureWhiteLabel"
    | "featureCustomDomain"
    | "featureAdvancedAnalytics"
    | "featureAccountManager"
    | "featureWorkflows"
    | "featureWorkflowLlm"
    | "featureLeadRescue";
  label: string;
}[] = [
  { key: "featureLeadExport", label: "Lead export" },
  { key: "featureCalendarBooking", label: "Calendar booking" },
  { key: "featureGmailSheets", label: "Gmail & Google Sheets" },
  { key: "featureWebhooks", label: "Webhooks" },
  { key: "featureWhiteLabel", label: "White-label branding" },
  { key: "featureCustomDomain", label: "Custom domain" },
  { key: "featureAdvancedAnalytics", label: "Advanced analytics & reporting" },
  { key: "featureAccountManager", label: "Dedicated account manager" },
  { key: "featureWorkflows", label: "Visual workflow builder" },
  { key: "featureWorkflowLlm", label: "AI workflow steps (LLM)" },
  { key: "featureLeadRescue", label: "Lead Rescue autopilot" },
];

function Field({
  label,
  value,
  onChange,
  required,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
  type?: string;
}) {
  const id = `pk-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-zinc-300">{label}</label>
      <input
        id={id}
        type={type}
        required={required}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="brand-input"
      />
    </div>
  );
}
