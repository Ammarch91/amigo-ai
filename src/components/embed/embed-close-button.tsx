"use client";

import { X } from "lucide-react";

export function EmbedCloseButton() {
  return (
    <button
      type="button"
      onClick={() => {
        if (typeof window !== "undefined" && window.parent !== window) {
          window.parent.postMessage({ type: "amigo:close" }, "*");
        }
      }}
      aria-label="Close chat"
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition hover:border-white/20 hover:text-white"
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
