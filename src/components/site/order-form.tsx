"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { formatMoney } from "@/lib/format";
import {
  planPriceCents,
  type BillingCycle,
  type PublicPricingPlan,
} from "@/lib/pricing";
import { authClient } from "@/lib/auth-client";
import { COUNTRIES } from "@/lib/countries";

type Service = {
  id: number;
  title: string;
  slug: string;
  shortDescription: string;
};

type PaymentType = "one_time" | "recurring" | "custom_quote";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#070510] px-4 py-3 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20";

const PAYMENT_OPTIONS: {
  value: string;
  label: string;
  paymentType: PaymentType;
  cycle?: BillingCycle;
}[] = [
  { value: "one_time", label: "One-Time", paymentType: "one_time" },
  { value: "monthly", label: "Monthly", paymentType: "recurring", cycle: "monthly" },
  { value: "yearly", label: "Yearly", paymentType: "recurring", cycle: "yearly" },
  { value: "custom_quote", label: "Custom Quote", paymentType: "custom_quote" },
];

export function OrderForm({
  services,
  plans,
  signedIn,
  defaultServiceId,
  defaultPlanId,
  defaultBilling,
}: {
  services: Service[];
  plans: PublicPricingPlan[];
  signedIn: boolean;
  defaultServiceId?: number | null;
  defaultPlanId?: number | null;
  defaultBilling?: BillingCycle;
}) {
  const router = useRouter();

  const [serviceId, setServiceId] = useState<number | null>(defaultServiceId ?? null);
  const [planId, setPlanId] = useState<number | null>(defaultPlanId ?? null);
  const [payment, setPayment] = useState<string>(defaultBilling === "yearly" ? "yearly" : "monthly");
  const [paymentType, setPaymentType] = useState<PaymentType>("recurring");
  const [billing, setBilling] = useState<BillingCycle>(defaultBilling ?? "monthly");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<string | null>(null);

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

  const currency = selectedPlan?.currency ?? "USD";
  const setupCents = selectedPlan?.setupPriceCents ?? 0;
  const periodCents = selectedPlan ? planPriceCents(selectedPlan, billing) : 0;
  const oneTimeCents = selectedPlan ? selectedPlan.priceCents + setupCents : 0;
  const recurringTotal = setupCents + periodCents;
  const periodLabel = billing === "yearly" ? "year" : "month";

  const estimatedTotal =
    paymentType === "custom_quote"
      ? null
      : paymentType === "one_time"
        ? oneTimeCents
        : recurringTotal;

  const billingTypeLabel =
    paymentType === "custom_quote"
      ? "Custom Quote"
      : paymentType === "one_time"
        ? "One-Time"
        : billing === "yearly"
          ? "Yearly"
          : "Monthly";

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function choosePayment(option: (typeof PAYMENT_OPTIONS)[number]) {
    setPayment(option.value);
    setPaymentType(option.paymentType);
    if (option.cycle) setBilling(option.cycle);
    setErrors((prev) => {
      if (!prev.planId) return prev;
      const next = { ...prev };
      delete next.planId;
      return next;
    });
  }

  function validate() {
    const next: Record<string, string> = {};
    if (form.customerName.trim().length < 2) next.customerName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "Enter a valid email address.";
    if (form.businessName.trim().length < 2)
      next.businessName = "Enter your business name.";
    if (!form.country.trim()) next.country = "Choose your country.";
    if (form.requirements.trim().length < 10)
      next.requirements = "Tell us a little about what you need (at least 10 characters).";
    if (paymentType !== "custom_quote" && !planId)
      next.planId = "Choose a package to continue.";
    if (!signedIn && password.length > 0 && password.length < 8)
      next.password = "Password must be at least 8 characters.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    setFormError(null);
    if (!validate()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          serviceId,
          packageId: planId,
          paymentType,
          billingCycle: paymentType === "recurring" ? billing : undefined,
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

      const orderNumber = json.data.orderNumber as string;
      let accountReady = signedIn;

      if (!signedIn && password.length >= 8) {
        try {
          const result = await authClient.signUp.email({
            name: form.customerName.trim(),
            email: form.email.trim(),
            password,
          });
          if (!result.error) {
            accountReady = true;
            await Promise.all([
              fetch(`/api/orders/${orderNumber}/claim`, { method: "POST" }),
              fetch("/api/account/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  businessName: form.businessName.trim(),
                  country: form.country.trim(),
                  websiteUrl: form.websiteUrl.trim(),
                }),
              }),
            ]);
            toast.success("Client portal account created");
          } else {
            toast.info("Order placed. Sign in with this email to track it.");
          }
        } catch {
          toast.info("Order placed. Sign in with this email to track it.");
        }
      }

      toast.success("Order submitted");
      if (accountReady) {
        router.push(`/order/${orderNumber}`);
        router.refresh();
      } else {
        setSuccessOrder(orderNumber);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "We could not submit your order.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  if (successOrder) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="rounded-3xl border border-white/10 bg-[#0f0a1e] p-8 text-center shadow-[0_40px_140px_-50px_rgba(139,92,246,0.55)] sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-2xl font-bold tracking-tight text-white">Order received</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Your order <span className="font-semibold text-white">{successOrder}</span> has been
            saved. We&apos;ll email you the next steps and a Payoneer payment request once the scope
            is confirmed.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/auth/sign-up"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 sm:w-auto"
            >
              Create a client portal <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/"
              className="inline-flex w-full items-center justify-center rounded-xl border border-white/15 px-5 py-3 text-sm text-white transition hover:bg-white/5 sm:w-auto"
            >
              Back to home
            </Link>
          </div>
          <p className="mt-4 text-xs text-zinc-500">
            Already have an account?{" "}
            <Link href="/auth/sign-in" className="text-violet-300 hover:text-violet-200">
              Sign in
            </Link>{" "}
            with the email you used for this order to track it.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start">
      <div className="space-y-6">
        <section className="brand-card p-6 sm:p-8">
          <h2 className="text-xl font-semibold tracking-tight text-white">
            <span className="text-zinc-500">1.</span> Service &amp; Billing Selection
          </h2>

          <div className="mt-6 grid gap-5">
            <div>
              <label htmlFor="order-service" className="mb-1.5 block text-sm text-zinc-300">
                Selected service
              </label>
              <div className="relative">
                <select
                  id="order-service"
                  value={serviceId === null ? "" : String(serviceId)}
                  onChange={(event) =>
                    setServiceId(event.target.value ? Number(event.target.value) : null)
                  }
                  className={`${fieldClass} appearance-none pr-10`}
                >
                  <option value="">Not sure yet — recommend for me</option>
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.title}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300"
                  aria-hidden="true"
                />
              </div>
              {selectedService ? (
                <p className="mt-1.5 text-xs text-zinc-500">{selectedService.shortDescription}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="order-package" className="mb-1.5 block text-sm text-zinc-300">
                Selected package <span className="text-zinc-500">(optional)</span>
              </label>
              <div className="relative">
                <select
                  id="order-package"
                  value={planId === null ? "" : String(planId)}
                  onChange={(event) => {
                    setPlanId(event.target.value ? Number(event.target.value) : null);
                    setErrors((prev) => {
                      if (!prev.planId) return prev;
                      const next = { ...prev };
                      delete next.planId;
                      return next;
                    });
                  }}
                  className={`${fieldClass} appearance-none pr-10`}
                  aria-describedby={errors.planId ? "order-package-error" : undefined}
                >
                  <option value="">Custom quote — let our team price it</option>
                  {plans.map((plan) => {
                    const monthly = planPriceCents(plan, "monthly");
                    const setup = plan.setupPriceCents;
                    const label =
                      setup > 0
                        ? `${plan.name} — Setup ${formatMoney(setup, plan.currency)} + ${formatMoney(monthly, plan.currency)}/mo`
                        : `${plan.name} — ${formatMoney(monthly, plan.currency)}/mo`;
                    return (
                      <option key={plan.id} value={plan.id}>
                        {label}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300"
                  aria-hidden="true"
                />
              </div>
              {errors.planId ? (
                <p id="order-package-error" className="mt-1.5 text-sm text-red-400">
                  {errors.planId}
                </p>
              ) : null}
            </div>

            <fieldset>
              <legend className="mb-2 block text-sm text-zinc-300">Payment type</legend>
              <div className="grid gap-2 sm:grid-cols-4">
                {PAYMENT_OPTIONS.map((option) => {
                  const active = payment === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => choosePayment(option)}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                        active
                          ? "border-violet-500 bg-violet-500/15 text-white"
                          : "border-white/10 bg-white/[0.02] text-zinc-400 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {paymentType === "recurring" ? (
                <p className="mt-2 text-xs text-zinc-500">
                  Billed {billing === "yearly" ? "yearly" : "monthly"}. You can switch billing later
                  by choosing a different package.
                </p>
              ) : null}
            </fieldset>
          </div>

          <p className="mt-6 text-xs leading-relaxed text-zinc-500">
            Recurring plans operate as manually invoiced recurring services via Payoneer Payment
            Requests (no silent automatic card charges).
          </p>
        </section>

        <section className="brand-card p-6 sm:p-8">
          <h2 className="text-xl font-semibold tracking-tight text-white">
            <span className="text-zinc-500">2.</span> Business &amp; Project Requirements
          </h2>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field
              label="Full name"
              value={form.customerName}
              onChange={(v) => set("customerName", v)}
              error={errors.customerName}
              autoComplete="name"
              placeholder="Jordan Blake"
              required
            />
            <Field
              label="Business email"
              type="email"
              value={form.email}
              onChange={(v) => set("email", v)}
              error={errors.email}
              autoComplete="email"
              placeholder="jordan@company.com"
              required
            />
            <Field
              label="Business name"
              value={form.businessName}
              onChange={(v) => set("businessName", v)}
              error={errors.businessName}
              autoComplete="organization"
              placeholder="Acme Dental Group"
              required
            />
            <div>
              <label htmlFor="country" className="mb-1.5 block text-sm text-zinc-300">
                Country <span className="text-red-400">*</span>
              </label>
              <select
                id="country"
                value={form.country}
                onChange={(event) => set("country", event.target.value)}
                autoComplete="country-name"
                className={fieldClass}
              >
                <option value="">Select country</option>
                {COUNTRIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              {errors.country ? (
                <p className="mt-1.5 text-sm text-red-400">{errors.country}</p>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <Field
                label="Website URL"
                optional
                value={form.websiteUrl}
                onChange={(v) => set("websiteUrl", v)}
                error={errors.websiteUrl}
                autoComplete="url"
                placeholder="https://example.com"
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
                placeholder="Describe the customer workflows, chatbot goals, CRM or booking tools, and desired outcomes..."
                className={fieldClass}
              />
              {errors.requirements ? (
                <p className="mt-1.5 text-sm text-red-400">{errors.requirements}</p>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm text-zinc-300" htmlFor="notes">
                Additional notes <span className="text-zinc-500">(optional)</span>
              </label>
              <textarea
                id="notes"
                rows={3}
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
                placeholder="Preferred timeline, time zone, or integration notes..."
                className={fieldClass}
              />
            </div>

            {signedIn ? (
              <div className="sm:col-span-2 flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-zinc-500">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                You&apos;re signed in, so this order will appear in your client portal automatically.
              </div>
            ) : (
              <div className="sm:col-span-2">
                <label htmlFor="portal-password" className="mb-1.5 block text-sm text-zinc-300">
                  Create a Client Portal Password{" "}
                  <span className="text-zinc-500">
                    (optional — recommended to track orders, invoices &amp; projects)
                  </span>
                </label>
                <div className="relative">
                  <input
                    id="portal-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrors((prev) => {
                        if (!prev.password) return prev;
                        const next = { ...prev };
                        delete next.password;
                        return next;
                      });
                    }}
                    autoComplete="new-password"
                    placeholder="Min 8 characters (leave blank for guest order)"
                    className={`${fieldClass} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.password ? (
                  <p className="mt-1.5 text-sm text-red-400">{errors.password}</p>
                ) : null}
                <p className="mt-1.5 text-xs text-zinc-500">
                  Leave blank to order as a guest — we&apos;ll email you the next steps.
                </p>
              </div>
            )}
          </div>

          {formError ? (
            <p
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {formError}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col-reverse items-stretch gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href="/request-quote"
              className="text-center text-sm text-violet-300 hover:text-violet-200 sm:text-left"
            >
              Need something custom? Request a quote
            </Link>
            <button
              type="button"
              onClick={submit}
              disabled={submitting}
              className="brand-glow inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Submitting…
                </>
              ) : (
                <>
                  Place order <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      <aside className="brand-card h-fit p-6 lg:sticky lg:top-24">
        <h2 className="text-base font-semibold text-white">Order Summary</h2>

        <dl className="mt-5 space-y-3.5 text-sm">
          <SummaryRow label="Service" value={selectedService?.title ?? "Not sure yet"} />
          <SummaryRow label="Package" value={selectedPlan?.name ?? "Custom quote"} />
          <SummaryRow label="Billing Type" value={billingTypeLabel.toUpperCase()} />
          <div className="border-t border-white/10 pt-3.5">
            <SummaryRow
              label={
                paymentType === "one_time" ? "Proposed One-Time" : "Proposed Setup / One-Time"
              }
              value={
                paymentType === "custom_quote"
                  ? "To be quoted"
                  : formatMoney(paymentType === "one_time" ? oneTimeCents : setupCents, currency)
              }
            />
          </div>
          {paymentType === "recurring" ? (
            <SummaryRow
              label={billing === "yearly" ? "Proposed Yearly Plan" : "Proposed Monthly Plan"}
              value={formatMoney(periodCents, currency)}
            />
          ) : null}
        </dl>

        <div className="mt-5 border-t border-white/10 pt-5">
          <p className="text-xs uppercase tracking-wider text-zinc-500">Estimated Total</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-white">
            {estimatedTotal === null ? "To be quoted" : formatMoney(estimatedTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {paymentType === "custom_quote"
              ? "Final pricing depends on confirmed requirements."
              : paymentType === "one_time"
                ? "One-time payment after scope confirmation"
                : `Proposed setup + first ${periodLabel}`}
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-white">
            <Wallet className="h-4 w-4 text-violet-300" aria-hidden="true" />
            Payoneer Order &amp; Payment Workflow
          </div>
          <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-zinc-400">
            <li className="flex gap-2">
              <span className="font-semibold text-zinc-500">1.</span>
              Your order is saved and reviewed by BotFlow AI.
            </li>
            <li className="flex gap-2">
              <span className="font-semibold text-zinc-500">2.</span>
              Once scope and final amount are confirmed, we issue an invoice with your Payoneer
              Payment Request link.
            </li>
            <li className="flex gap-2">
              <span className="font-semibold text-zinc-500">3.</span>
              After you pay and we verify receipt in Payoneer, your order becomes Paid and project
              delivery starts.
            </li>
          </ol>
        </div>

        <p className="mt-4 flex items-start gap-2 rounded-xl border border-violet-500/20 bg-violet-500/[0.06] px-3.5 py-3 text-xs leading-relaxed text-zinc-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
          No immediate charge occurs on this screen. Final pricing depends on confirmed
          requirements and third-party integrations.
        </p>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-zinc-600">
          <Lock className="h-3 w-3" aria-hidden="true" /> No card details are collected or stored.
        </p>
      </aside>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-zinc-400">{label}</dt>
      <dd className="text-right font-medium text-white">{value}</dd>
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
  optional,
  placeholder,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
  required?: boolean;
  optional?: boolean;
  placeholder?: string;
  autoComplete?: string;
}) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div>
      <label className="mb-1.5 block text-sm text-zinc-300" htmlFor={id}>
        {label} {required && <span className="text-red-400">*</span>}
        {optional && <span className="text-zinc-500">(optional)</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        className={fieldClass}
      />
      {error && <p className="mt-1.5 text-sm text-red-400">{error}</p>}
    </div>
  );
}
