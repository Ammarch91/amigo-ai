import { Bot, User } from "lucide-react";
import type { LeadTranscriptMessage } from "@/lib/leads";

export function LeadTranscript({ transcript }: { transcript: LeadTranscriptMessage[] }) {
  if (!transcript || transcript.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-center text-sm text-zinc-500">
        No chat transcript was attached to this lead.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {transcript.map((message, index) =>
        message.role === "user" ? (
          <div key={index} className="flex items-start justify-end gap-2.5">
            <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-gradient-to-r from-emerald-700 to-teal-700 px-3.5 py-2.5 text-sm leading-relaxed text-white">
              {message.content}
            </div>
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-300">
              <User className="h-4 w-4" />
            </span>
          </div>
        ) : (
          <div key={index} className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
              <Bot className="h-4 w-4" />
            </span>
            <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100">
              {message.content}
            </div>
          </div>
        ),
      )}
    </div>
  );
}
