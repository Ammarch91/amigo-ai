"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

export function SuccessRedirect({ seconds = 5 }: { seconds?: number }) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          clearInterval(timer);
          router.push("/dashboard");
          router.refresh();
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [router]);

  return (
    <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
      <button
        type="button"
        onClick={() => {
          router.push("/dashboard");
          router.refresh();
        }}
        className="brand-glow inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 font-medium text-white transition hover:opacity-90"
      >
        Go to dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
      <p className="text-xs text-zinc-500">
        {remaining > 0 ? `Redirecting automatically in ${remaining}s…` : "Redirecting…"}
      </p>
    </div>
  );
}
