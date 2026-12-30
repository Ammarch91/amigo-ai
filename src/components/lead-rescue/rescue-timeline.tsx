import { MailQuestion } from "lucide-react";
import { SectionHeader } from "@/components/ui-blocks";
import { formatDateTime } from "@/lib/format";
import { RescueActions } from "./rescue-actions";

type TimelineMessage = {
  id: number;
  step: number;
  subject: string;
  status: string;
  provider: string;
  sentAt: string | null;
  createdAt: string;
  error: string;
  attempts: number;
};

type TimelineEvent = {
  id: number;
  type: string;
  detail: string;
  createdAt: string;
};

const messageStatusStyles: Record<string, string> = {
  sent: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  simulated: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  failed: "border-red-500/30 bg-red-500/10 text-red-300",
  pending: "border-sky-500/30 bg-sky-500/10 text-sky-300",
};

const eventLabels: Record<string, string> = {
  enrolled: "Enrolled in Lead Rescue",
  sent: "Follow-up sent",
  simulated: "Follow-up logged (no provider)",
  paused: "Sequence paused",
  resumed: "Sequence resumed",
  stopped: "Sequence stopped",
  completed: "Sequence completed",
  unsubscribed: "Lead unsubscribed",
  deferred: "Send deferred",
  delivery_failed: "Delivery failed",
};

export function RescueTimeline({
  enrollment,
  stepCount,
  messages,
  events,
}: {
  enrollment: {
    id: number;
    status: string;
    stopReason: string;
    stepIndex: number;
    nextSendAt: string | null;
    lastSentAt: string | null;
    createdAt: string;
  } | null;
  stepCount: number;
  messages: TimelineMessage[];
  events: TimelineEvent[];
}) {
  if (!enrollment) {
    return (
      <div className="brand-card p-6">
        <SectionHeader title="Lead Rescue" />
        <div className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
          <MailQuestion className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-zinc-400">
            This lead isn&apos;t enrolled in Lead Rescue. New leads are enrolled automatically when
            autopilot is enabled on the assistant&apos;s campaign.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="brand-card p-6">
      <SectionHeader
        title="Lead Rescue"
        action={<RescueActions enrollmentId={enrollment.id} status={enrollment.status} compact />}
      />

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <div>
          <p className="text-xs text-zinc-500">Status</p>
          <p className="mt-0.5 capitalize text-zinc-200">
            {enrollment.status === "stopped"
              ? `Stopped${enrollment.stopReason ? ` · ${enrollment.stopReason.replace(/_/g, " ")}` : ""}`
              : enrollment.status}
          </p>
        </div>
        <div>
          <p className="text-xs text-zinc-500">Progress</p>
          <p className="mt-0.5 text-zinc-200">
            {messages.filter((message) => message.status === "sent").length} / {stepCount} sent
          </p>
        </div>
        <div>
          <p className="text-xs text-zinc-500">
            {enrollment.status === "active" ? "Next email" : "Last activity"}
          </p>
          <p className="mt-0.5 text-zinc-200">
            {enrollment.status === "active"
              ? formatDateTime(enrollment.nextSendAt)
              : formatDateTime(enrollment.lastSentAt ?? enrollment.createdAt)}
          </p>
        </div>
      </div>

      {messages.length > 0 ? (
        <ul className="mt-5 space-y-2.5">
          {messages.map((message) => (
            <li
              key={message.id}
              className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-zinc-200">
                  <span className="text-zinc-500">Email {message.step + 1}:</span>{" "}
                  {message.subject || "(no subject)"}
                </p>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                    messageStatusStyles[message.status] ??
                    "border-white/10 bg-white/[0.03] text-zinc-400"
                  }`}
                >
                  {message.status === "simulated" ? "logged only" : message.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {message.sentAt ? formatDateTime(message.sentAt) : "Not sent"}
                {message.provider ? ` · ${message.provider}` : ""}
                {message.attempts > 1 ? ` · ${message.attempts} attempts` : ""}
              </p>
              {message.error ? (
                <p className="mt-1 text-xs text-amber-300/80">{message.error}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-zinc-500">No follow-up emails have been sent yet.</p>
      )}

      {events.length > 0 ? (
        <div className="mt-5 border-t border-white/[0.06] pt-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-zinc-500">Activity</p>
          <ul className="mt-2.5 space-y-2 text-xs text-zinc-400">
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap items-baseline gap-2">
                <span className="text-zinc-500">{formatDateTime(event.createdAt)}</span>
                <span className="text-zinc-300">
                  {eventLabels[event.type] ?? event.type.replace(/_/g, " ")}
                </span>
                {event.detail ? <span className="text-zinc-500">— {event.detail}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
