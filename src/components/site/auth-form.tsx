"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Bot, Eye, EyeOff, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { COUNTRIES } from "@/lib/countries";


const fieldClass = "brand-input px-4 py-3";

export function AuthForm({
  mode,
  planSlug = null,
  billingInterval = null,
  templateId = null,
}: {
  mode: "sign-in" | "sign-up";
  planSlug?: string | null;
  billingInterval?: "month" | "year" | null;
  templateId?: string | null;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [country, setCountry] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<"credentials" | "two-factor">("credentials");
  const [code, setCode] = useState("");
  const [backupMode, setBackupMode] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const isSignUp = mode === "sign-up";

  function finishSignIn(createdAccount: boolean) {
    toast.success(createdAccount ? "Account created" : "Signed in");
    if (createdAccount && planSlug) {
      const query = new URLSearchParams({ plan: planSlug });
      if (billingInterval) query.set("billing", billingInterval);
      if (templateId) query.set("template", templateId);
      router.push(`/subscribe/payment?${query.toString()}`);
    } else if (templateId) {
      router.push(`/start?template=${encodeURIComponent(templateId)}`);
    } else {
      router.push("/dashboard");
    }
    router.refresh();
  }

  async function verifyTwoFactor(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = code.trim();
    if (backupMode ? trimmed.length < 6 : !/^\d{6}$/.test(trimmed)) {
      setError(
        backupMode ? "Enter one of your backup codes." : "Enter the 6-digit code from your app.",
      );
      return;
    }

    setVerifying(true);
    try {
      const result = backupMode
        ? await authClient.twoFactor.verifyBackupCode({ code: trimmed })
        : await authClient.twoFactor.verifyTotp({ code: trimmed });

      if (result.error) {
        setError(
          result.error.message ??
            (backupMode ? "That backup code was not accepted." : "That code is not valid."),
        );
        return;
      }

      finishSignIn(false);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setVerifying(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isSignUp && name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({
            name: name.trim(),
            email: email.trim(),
            password,
            callbackURL: "/dashboard/settings",
          })
        : await authClient.signIn.email({
            email: email.trim(),
            password,
            callbackURL: "/dashboard/settings",
          });

      if (result.error) {
        const code = (result.error as { code?: string }).code;
        setError(
          code === "EMAIL_NOT_VERIFIED"
            ? "Verify your email address to sign in. We sent a fresh link to your inbox."
            : (result.error.message ?? "We could not sign you in. Please try again."),
        );
        return;
      }

      if (!isSignUp && (result.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
        setCode("");
        setBackupMode(false);
        setStage("two-factor");
        toast.info("Enter your two-factor code to finish signing in.");
        return;
      }

      if (isSignUp) {
        const profile = {
          businessName: businessName.trim(),
          country,
          websiteUrl: websiteUrl.trim(),
        };
        if (profile.businessName || profile.country || profile.websiteUrl) {
          try {
            const res = await fetch("/api/account/profile", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(profile),
            });
            if (!res.ok) {
              toast.error("Account created. Add your business details in account settings.");
            }
          } catch {
            toast.error("Account created. Add your business details in account settings.");
          }
        }
      }

      finishSignIn(isSignUp);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="brand-shell relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="brand-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,black_60%,transparent)]" />
        <div className="absolute left-1/2 top-[-18%] h-[520px] w-[760px] -translate-x-1/2 rounded-full bg-orange-700/15 blur-[130px]" />
        <div className="absolute bottom-[-22%] right-[-8%] h-[420px] w-[520px] rounded-full bg-orange-800/10 blur-[130px]" />
      </div>

      <div
        className={`relative mx-auto flex min-h-screen w-full flex-col justify-center px-4 py-10 sm:py-14 ${
          isSignUp ? "max-w-3xl" : "max-w-2xl"
        }`}
      >
        <div className="brand-panel p-6 sm:p-10">
          <div className="flex justify-center">
            <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Amigo AI home">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-700 shadow-lg shadow-orange-900/40">
                <Bot className="h-6 w-6 text-white" aria-hidden="true" />
              </span>
              <span className="text-xl font-semibold tracking-tight text-white">
                Amigo <span className="brand-gradient-text">AI</span>
              </span>
            </Link>
          </div>

          <div className="mt-6 text-center">
            <p className="brand-eyebrow justify-center">
              {stage === "two-factor"
                ? "Two-factor check"
                : isSignUp
                  ? "Create your account"
                  : "Welcome back"}
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-[2rem]">
              {stage === "two-factor"
                ? "Enter your code"
                : isSignUp
                  ? "Create Customer Account"
                  : "Client Portal Sign In"}
            </h1>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">
              {stage === "two-factor"
                ? "Open your authenticator app and enter the 6-digit code for Amigo AI."
                : isSignUp
                  ? "Manage your AI assistants, subscription, invoices, and support requests."
                  : "Track your subscriptions, invoices, and account activity."}
            </p>
          </div>

          {stage === "two-factor" ? (
            <form onSubmit={verifyTwoFactor} className="mt-8 space-y-5">
              <div>
                <label htmlFor="two-factor-code" className="mb-1.5 block text-sm text-zinc-300">
                  {backupMode ? "Backup code" : "Authentication code"}
                </label>
                <input
                  id="two-factor-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode={backupMode ? "text" : "numeric"}
                  autoComplete="one-time-code"
                  autoFocus
                  placeholder={backupMode ? "Enter a backup code" : "123456"}
                  className={`${fieldClass} tracking-[0.3em]`}
                />
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300"
                >
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={verifying}
                className="brand-btn-primary brand-glow w-full px-5 py-3.5 text-sm font-semibold"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Verifying…
                  </>
                ) : (
                  <>
                    Verify and sign in
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>

              <div className="flex flex-col items-center gap-2 text-center text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setBackupMode((value) => !value);
                    setCode("");
                    setError(null);
                  }}
                  className="text-orange-300 hover:text-orange-200"
                >
                  {backupMode ? "Use an authenticator code instead" : "Use a backup code instead"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStage("credentials");
                    setCode("");
                    setError(null);
                    setBackupMode(false);
                  }}
                  className="text-zinc-400 hover:text-zinc-200"
                >
                  Back to sign in
                </button>
              </div>
            </form>
          ) : (
          <form onSubmit={submit} className="mt-8 space-y-5">
            {isSignUp ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-sm text-zinc-300">
                    Full name
                  </label>
                  <input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    placeholder="Alex Morgan"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm text-zinc-300">
                    Business email
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="alex@company.com"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label htmlFor="business-name" className="mb-1.5 block text-sm text-zinc-300">
                    Business name
                  </label>
                  <input
                    id="business-name"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    autoComplete="organization"
                    placeholder="BrightSmile Dental"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label htmlFor="country" className="mb-1.5 block text-sm text-zinc-300">
                    Country
                  </label>
                  <select
                    id="country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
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
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="website" className="mb-1.5 block text-sm text-zinc-300">
                    Website URL <span className="text-zinc-500">(optional)</span>
                  </label>
                  <input
                    id="website"
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    autoComplete="url"
                    placeholder="https://example.com"
                    className={fieldClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="password" className="mb-1.5 block text-sm text-zinc-300">
                    Password <span className="text-zinc-500">(min 8 characters)</span>
                  </label>
                  <PasswordInput
                    id="password"
                    value={password}
                    onChange={setPassword}
                    show={showPassword}
                    onToggle={() => setShowPassword((value) => !value)}
                    autoComplete="new-password"
                    placeholder="Create a strong password"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm text-zinc-300">
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="you@company.com"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <label htmlFor="password" className="text-sm text-zinc-300">
                      Password
                    </label>
                    <Link
                      href="/auth/forgot-password"
                      className="text-xs text-orange-300 hover:text-orange-200"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <PasswordInput
                    id="password"
                    value={password}
                    onChange={setPassword}
                    show={showPassword}
                    onToggle={() => setShowPassword((value) => !value)}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                  />
                </div>
              </div>
            )}

            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="brand-btn-primary brand-glow w-full px-5 py-3.5 text-sm font-semibold"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Please wait…
                </>
              ) : (
                <>
                  {isSignUp ? "Create Account" : "Sign In"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
          )}

          {stage === "credentials" ? (
          <p className="mt-6 border-t border-white/[0.07] pt-5 text-center text-sm text-zinc-400">
            {isSignUp ? (
              <>
                Already have an account?{" "}
                <Link
                  href={
                    templateId
                      ? `/auth/sign-in?template=${encodeURIComponent(templateId)}`
                      : "/auth/sign-in"
                  }
                  className="text-orange-300 hover:text-orange-200"
                >
                  Sign in here
                </Link>
              </>
            ) : (
              <>
                New to Amigo AI?{" "}
                <Link
                  href={
                    templateId
                      ? `/auth/sign-up?template=${encodeURIComponent(templateId)}`
                      : "/auth/sign-up"
                  }
                  className="text-orange-300 hover:text-orange-200"
                >
                  Create a customer account
                </Link>
              </>
            )}
          </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  show,
  onToggle,
  autoComplete,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle: () => void;
  autoComplete: string;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className={`${fieldClass} pr-11`}
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300"
      >
        {show ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
