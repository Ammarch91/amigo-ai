"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Bot, KeyRound, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const linkError = searchParams.get("error");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const invalidLink = !token || linkError === "INVALID_TOKEN";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("This reset link is missing its token. Request a new link.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Both passwords must match.");
      return;
    }
    setSubmitting(true);
    try {
      const { error: resetError } = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (resetError) {
        setError(
          resetError.message ??
            "This reset link is invalid or has expired. Request a new one.",
        );
        return;
      }
      toast.success("Password updated. Sign in with your new password.");
      router.push("/auth/sign-in");
      router.refresh();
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
        <div className="absolute left-1/2 top-[-22%] h-[420px] w-[640px] -translate-x-1/2 rounded-full bg-orange-700/15 blur-[130px]" />
      </div>

      <div className="relative w-full max-w-md">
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

        <div className="brand-panel mt-8 p-6 sm:p-8">
          <div className="text-center">
            <span className="brand-icon-chip mx-auto">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Choose a new password
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              {invalidLink
                ? "This reset link is invalid or has expired."
                : "Pick a strong password with at least 8 characters."}
            </p>
          </div>

          {invalidLink ? (
            <div className="mt-6 space-y-3 text-center">
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                Reset links work for 1 hour and can only be used once. Request a fresh link to
                continue.
              </p>
              <Link href="/auth/forgot-password" className="brand-btn-primary brand-glow w-full px-5 py-3">
                Request a new link
              </Link>
              <Link
                href="/auth/sign-in"
                className="inline-flex w-full items-center justify-center gap-1.5 text-center text-sm text-zinc-400 transition hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm text-zinc-300">
                  New password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="brand-input px-4 py-3"
                />
              </div>
              <div>
                <label htmlFor="confirm" className="mb-1.5 block text-sm text-zinc-300">
                  Confirm password
                </label>
                <input
                  id="confirm"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Repeat your new password"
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
                    <Loader2 className="h-4 w-4 animate-spin" /> Saving…
                  </>
                ) : (
                  "Update password"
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
