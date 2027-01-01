"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void fetch("/api/errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: error.message || "Unknown client error",
        stack: error.stack,
        digest: error.digest,
        url: typeof window !== "undefined" ? window.location.href : undefined,
      }),
    }).catch(() => undefined);
  }, [error]);

  return (
    <div className="brand-shell flex min-h-screen items-center justify-center px-4 py-16">
      <div className="brand-panel w-full max-w-lg p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-300">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-xl font-semibold text-white">Something went wrong</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          An unexpected error occurred. We&apos;ve logged it so we can fix it. You can try again, or
          head back to your dashboard.
        </p>
        {error.digest ? (
          <p className="mt-2 font-mono text-[11px] text-zinc-600">Reference: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => reset()} className="brand-btn-primary px-5 py-2.5 text-sm">
            Try again
          </button>
          <a href="/dashboard" className="brand-btn-secondary px-5 py-2.5 text-sm">
            Go to dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
