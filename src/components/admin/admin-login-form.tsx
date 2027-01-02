"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Bot, Eye, EyeOff, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

const fieldClass = "brand-input px-4 py-3";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<"credentials" | "two-factor">("credentials");
  const [code, setCode] = useState("");
  const [backupMode, setBackupMode] = useState(false);
  const [verifying, setVerifying] = useState(false);

  async function finishSignIn() {
    const session = await authClient.getSession();
    const role = (session.data?.user as { role?: string } | undefined)?.role;
    if (role !== "admin") {
      await authClient.signOut();
      setError("This account does not have admin access.");
      return;
    }
    toast.success("Signed in to admin");
    router.push("/admin");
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

      await finishSignIn();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setVerifying(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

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
      const result = await authClient.signIn.email({ email: email.trim(), password });

      if (result.error) {
        setError(result.error.message ?? "Sign in failed. Check your details and try again.");
        return;
      }

      if ((result.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
        setCode("");
        setBackupMode(false);
        setStage("two-factor");
        toast.info("Enter your two-factor code to finish signing in.");
        return;
      }

      await finishSignIn();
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

      <div className="relative mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center px-4 py-10 sm:py-14">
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
              {stage === "two-factor" ? "Two-factor check" : "Restricted area"}
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-[2rem]">
              {stage === "two-factor" ? "Enter your code" : "Admin Sign In"}
            </h1>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">
              {stage === "two-factor"
                ? "Open your authenticator app and enter the 6-digit code for Amigo AI."
                : "Sign in with an administrator account to manage the platform."}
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
                    placeholder="admin@company.com"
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
                    Sign In
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}

          {stage === "credentials" ? (
            <p className="mt-6 border-t border-white/[0.07] pt-5 text-center text-sm text-zinc-400">
              Looking for the customer area?{" "}
              <Link href="/auth/sign-in" className="text-orange-300 hover:text-orange-200">
                Client portal sign in
              </Link>
            </p>
          ) : null}
        </div>

        <p className="mt-6 text-center text-xs text-zinc-500">
          <Link href="/" className="transition hover:text-zinc-300">
            Back to website
          </Link>
        </p>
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
