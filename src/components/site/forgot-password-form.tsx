"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Bot, Loader2, MailCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      const { error: authError } = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: "/auth/reset-password",
      });
      if (authError) {
        setError(authError.message ?? "We could not start the reset. Try again.");
        return;
      }
      setSent(true);
      toast.success("Reset link requested");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="brand-shell relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-16">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="brand-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,black_55%,transparent)]" />
        <div className="absolute left-1/2 top-[-22%] h-[420px] w-[640px] -translate-x-1/2 rounded-full bg-violet-600/15 blur-[130px]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Amigo AI home">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-lg shadow-violet-900/40">
              <Bot className="h-6 w-6 text-white" aria-hidden="true" />
            </span>
            <span className="text-xl font-semibold tracking-tight text-white">
              Amigo <span className="brand-gradient-text">AI</span>
            </span>
          </Link>
        </div>

        <div className="brand-panel mt-8 p-6 sm:p-8">
          <div className="text-center">
            <span className="brand-icon-chip mx-auto">
              <MailCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Reset your password
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              We will email you a link to choose a new password.
            </p>
          </div>

          {sent ? (
            <div className="mt-6 space-y-3 text-center">
              <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 text-sm text-emerald-200">
                If an account exists for <span className="font-medium text-white">{email}</span>, a reset
                link is on its way.
              </p>
              <p className="text-xs leading-relaxed text-zinc-500">
                Email delivery is not configured in this environment yet, so the link is
                logged on the server rather than sent.
              </p>
              <Link href="/auth/sign-in" className="brand-btn-secondary mt-3 w-full">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm text-zinc-300">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@company.com"
                  className="brand-input px-4 py-3"
                />
              </div>
              {error && (
                <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="brand-btn-primary brand-glow w-full px-5 py-3"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Sending…
                  </>
                ) : (
                  "Send reset link"
                )}
              </button>
              <Link
                href="/auth/sign-in"
                className="inline-flex w-full items-center justify-center gap-1.5 text-center text-sm text-zinc-400 transition hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to sign in
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
