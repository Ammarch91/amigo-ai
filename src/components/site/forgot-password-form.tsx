"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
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
    <div className="mx-auto w-full max-w-md px-4 py-16 sm:py-24">
      <h1 className="text-center text-3xl font-bold tracking-tight text-white">
        Reset your password
      </h1>
      <p className="mt-2 text-center text-sm text-zinc-400">
        We will email you a link to choose a new password.
      </p>

      {sent ? (
        <div className="brand-card mt-8 p-6 text-center">
          <p className="text-sm text-zinc-300">
            If an account exists for <span className="text-white">{email}</span>, a reset
            link is on its way.
          </p>
          <p className="mt-3 text-xs text-zinc-500">
            Email delivery is not configured in this environment yet, so the link is
            logged on the server rather than sent.
          </p>
          <Link
            href="/auth/sign-in"
            className="mt-6 inline-flex rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white transition hover:bg-white/5"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="brand-card mt-8 space-y-4 p-6">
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
              className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
            />
          </div>
          {error && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Sending…
              </>
            ) : (
              "Send reset link"
            )}
          </button>
          <Link href="/auth/sign-in" className="block text-center text-sm text-zinc-400 hover:text-white">
            Back to sign in
          </Link>
        </form>
      )}
    </div>
  );
}
