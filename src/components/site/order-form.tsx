"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { formatMoney } from "@/lib/format";
import {
  planPriceCents,
  planSavingsPercent,
  type BillingCycle,
  type PublicPricingPlan,
} from "@/lib/pricing";
import { BillingToggle } from "./billing-toggle";

type Service = {
  id: number;
  title: string;
  slug: string;
  shortDescription: string;
};

export function OrderForm({
  services,
  plans,
  defaultServiceId,
  defaultPlanId,
  defaultBilling,
}: {
  services: Service[];
  plans: PublicPricingPlan[];
  defaultServiceId?: number | null;
  defaultPlanId?: number | null;
  defaultBilling?: BillingCycle;
}) {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [serviceId, setServiceId] = useState<number | null>(defaultServiceId ?? null);
  const [planId, setPlanId] = useState<number | null>(defaultPlanId ?? null);
  const [billing, setBilling] = useState<BillingCycle>(defaultBilling ?? "monthly");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    customerName: "",
    email: "",
    businessName: "",
    country: "",
    websiteUrl: "",
    requirements: "",
    notes: "",
  });

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId) ?? null,
    [services, serviceId],
  );
  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === planId) ?? null,
    [plans, planId],
  );

  const maxSavings = Math.max(0, ...plans.map(planSavingsPercent));
  const currency = selectedPlan?.currency ?? "USD";
  const setupCents = selectedPlan?.setupPriceCents ?? 0;
  const periodCents = selectedPlan ? planPriceCents(selectedPlan, billing) : 0;
  const dueNow = periodCents + setupCents;
  const recurring = periodCents;
  const periodLabel = billing === "yearly" ? "year" : "month";

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validatePlanStep() {
    const next: Record<string, string> = {};
    if (!planId) next.planId = "Choose a plan to continue.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function validateDetailsStep() {
    const next: Record<string, string> = {};
    if (form.customerName.trim().length < 2) next.customerName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "Enter a valid email address.";
    if (form.requirements.trim().length < 10)
      next.requirements = "Tell us a little about what you need (at least 10 characters).";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    if (!validateDetailsStep()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          serviceId,
          packageId: planId,
          paymentType: "recurring",
          billingCycle: billing,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (json.issues) {
          const mapped: Record<string, string> = {};
          for (const issue of json.issues) mapped[issue.path] = issue.message;
          setErrors(mapped);
        }
        throw new Error(json.error ?? "We could not submit your order.");
      }
      toast.success("Order submitted");
      router.push(`/order/${json.data.orderNumber}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "We could not submit your order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="brand-card p-6 sm:p-8">
        <ol className="mb-8 flex items-center gap-3 text-sm">
          {["Plan", "Focus", "Details"].map((label, index) => {
            const n = index + 1;
            return (
              <li key={label} className="flex items-center gap-3">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                    step >= n
                      ? "bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white"
                      : "border border-white/15 text-zinc-500"
                  }`}
                >
                  {step > n ? <CheckCircle2 className="h-4 w-4" /> : n}
                </span>
                <span className={step >= n ? "text-white" : "text-zinc-500"}>{label}</span>
                {index < 2 && <span className="h-px w-6 bg-white/10 sm:w-12" />}
              </li>
            );
          })}
        </ol>

        {step === 1 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-white">Choose your plan</h2>
              <BillingToggle value={billing} onChange={setBilling} maxSavings={maxSavings} />
            </div>

            {plans.length === 0 ? (
              <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-zinc-400">
                Plans are being updated. In the meantime,{" "}
                <Link
                  href="/request-quote"
                  className="font-medium text-violet-300 underline underline-offset-2"
                >
                  request a custom quote
                </Link>{" "}
                and we will price it for you.
              </p>
            ) : (
              <>
                <div className="mt-5 grid gap-3 lg:grid-cols-3">
                  {plans.map((plan) => {
                    const selected = planId === plan.id;
                    const price = planPriceCents(plan, billing);
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => {
                          setPlanId(plan.id);
                          setErrors({});
                        }}
                        className={`flex flex-col rounded-xl border p-4 text-left transition ${
                          selected
                            ? "border-violet-500 bg-violet-500/10"
                            : "border-white/10 hover:border-white/25"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-white">{plan.name}</span>
                          {plan.isFeatured && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-violet-200">
                              <Sparkles className="h-3 w-3" aria-hidden="true" /> Popular
                            </span>
                          )}
                        </span>
                        <span className="mt-2 flex items-baseline gap-1">
                          <span className="text-2xl font-bold text-white">
                            {formatMoney(price, plan.currency)}
                          </span>
                          <span className="text-xs text-zinc-400">/{periodLabel}</span>
                        </span>
                        <span className="mt-1 text-xs leading-relaxed text-zinc-400">
                          {plan.description}
                        </span>
                        {plan.features.length > 0 && (
                          <span className="mt-3 block space-y-1.5 text-xs text-zinc-300">
                            {plan.features.slice(0, 4).map((feature) => (
                              <span key={feature} className="flex items-start gap-2">
                                <Check
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400"
                                  aria-hidden="true"
                                />
                                <span>{feature}</span>
                              </span>
                            ))}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                  Billed {billing === "yearly" ? "annually" : "monthly"}. Plans are invoiced
                  manually via Payoneer — nothing is charged automatically. Need something
                  custom?{" "}
                  <Link
                    href="/request-quote"
                    className="font-medium text-violet-300 underline underline-offset-2"
                  >
                    Request a quote
                  </Link>
                  .
                </p>
                {errors.planId && <p className="mt-3 text-sm text-red-400">{errors.planId}</p>}
              </>
            )}
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="text-xl font-semibold text-white">Where should we focus?</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Pick the main area you want to automate, or let our team recommend the best fit.
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setServiceId(null)}
                className={`rounded-xl border p-4 text-left transition ${
                  serviceId === null
                    ? "border-violet-500 bg-violet-500/10"
                    : "border-white/10 hover:border-white/25"
                }`}
              >
                <span className="block text-sm font-medium text-white">Not sure yet</span>
                <span className="mt-1 block text-xs leading-relaxed text-zinc-400">
                  We will review your requirements and suggest the best starting point.
                </span>
              </button>
              {services.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => setServiceId(service.id)}
                  className={`rounded-xl border p-4 text-left transition ${
                    serviceId === service.id
                      ? "border-violet-500 bg-violet-500/10"
                      : "border-white/10 hover:border-white/25"
                  }`}
                >
                  <span className="block text-sm font-medium text-white">{service.title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-zinc-400">
                    {service.shortDescription}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="text-xl font-semibold text-white">Your details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field
                label="Full name"
                value={form.customerName}
                onChange={(v) => set("customerName", v)}
                error={errors.customerName}
                autoComplete="name"
                required
              />
              <Field
                label="Email"
                type="email"
                value={form.email}
                onChange={(v) => set("email", v)}
                error={errors.email}
                autoComplete="email"
                required
              />
              <Field
                label="Business name"
                value={form.businessName}
                onChange={(v) => set("businessName", v)}
                error={errors.businessName}
                autoComplete="organization"
              />
              <Field
                label="Country"
                value={form.country}
                onChange={(v) => set("country", v)}
                error={errors.country}
                autoComplete="country-name"
              />
              <div className="sm:col-span-2">
                <Field
                  label="Website URL"
                  value={form.websiteUrl}
                  onChange={(v) => set("websiteUrl", v)}
                  error={errors.websiteUrl}
                  autoComplete="url"
                  placeholder="https://"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm text-zinc-300" htmlFor="requirements">
                  Business requirements <span className="text-red-400">*</span>
                </label>
                <textarea
                  id="requirements"
                  rows={5}
                  value={form.requirements}
                  onChange={(e) => set("requirements", e.target.value)}
                  placeholder="What should the bot or automation do? Which tools should it connect to?"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
                />
                {errors.requirements && (
                  <p className="mt-1.5 text-sm text-red-400">{errors.requirements}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm text-zinc-300" htmlFor="notes">
                  Additional notes
                </label>
                <textarea
                  id="notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
                />
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-6">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || submitting}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white transition hover:bg-white/5 disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 1 ? validatePlanStep() : true) {
                  setErrors({});
                  setStep((s) => s + 1);
                }
              }}
              disabled={plans.length === 0 && step === 1}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
            >
              Continue <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={submitting || !selectedPlan}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Submitting…
                </>
              ) : (
                "Place order"
              )}
            </button>
          )}
        </div>
      </div>

      <aside className="brand-card h-fit p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Order summary
        </h2>
        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">Plan</dt>
            <dd className="text-right text-white">
              {selectedPlan?.name ?? "Not selected yet"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">Billing</dt>
            <dd className="text-right text-white">
              {billing === "yearly" ? "Yearly (manually invoiced)" : "Monthly (manually invoiced)"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">Focus</dt>
            <dd className="text-right text-white">
              {selectedService?.title ?? "Not sure yet"}
            </dd>
          </div>
          {setupCents > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-400">One-time setup</dt>
              <dd className="text-right text-white">{formatMoney(setupCents, currency)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4 border-t border-white/10 pt-3">
            <dt className="text-zinc-400">Due after approval</dt>
            <dd className="text-right text-white">{formatMoney(dueNow, currency)}</dd>
          </div>
          {recurring > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-400">Then per {periodLabel}</dt>
              <dd className="text-right text-white">{formatMoney(recurring, currency)}</dd>
            </div>
          )}
        </dl>
        <p className="mt-5 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs leading-relaxed text-zinc-500">
          Payment is requested by our team after the scope is confirmed. You will
          receive a Payoneer payment reference and instructions. Plans are invoiced
          manually — nothing is charged automatically.
        </p>
      </aside>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  error,
  type = "text",
  required,
  placeholder,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  autoComplete?: string;
}) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div>
      <label className="mb-1.5 block text-sm text-zinc-300" htmlFor={id}>
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
      />
      {error && <p className="mt-1.5 text-sm text-red-400">{error}</p>}
    </div>
  );
}
