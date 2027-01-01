"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Bot,
  CalendarClock,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  User,
  UserPlus,
  X,
} from "lucide-react";
import type { ChatDesign } from "@/lib/chat-design";
import {
  bubbleRadius,
  chatSurfaceStyle,
  defaultChatDesign,
  fontStack,
  sendButtonStyle,
} from "@/lib/chat-design";

type ChatTurn = { role: "user" | "assistant"; content: string };

type PublicAgent = {
  name: string;
  businessName: string;
  greeting: string;
  conversationQuestions: string[];
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none disabled:opacity-60";

const brandGradient = {
  backgroundImage:
    "linear-gradient(120deg, var(--brand-from, #059669), var(--brand-to, #14b8a6))",
} as const;

function newSessionId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

const brandTint = {
  backgroundColor: "color-mix(in srgb, var(--brand-from, #059669) 16%, transparent)",
  color: "var(--brand-from, #34d399)",
} as const;


function AssistantAvatar({ logoUrl }: { logoUrl: string }) {
  return (
    <span
      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg"
      style={brandTint}
    >
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt=""
          width={28}
          height={28}
          className="h-full w-full object-contain p-0.5"
          unoptimized
        />
      ) : (
        <Bot className="h-4 w-4" />
      )}
    </span>
  );
}

export function PublicAgentChat({
  projectId,
  agent,
  bookingEnabled = false,
  variant = "page",
  design = defaultChatDesign(),
  logoUrl = "",
  welcomeMessage = "",
  source = "chat",
  host = "",
}: {
  projectId: number;
  agent: PublicAgent;
  bookingEnabled?: boolean;
  variant?: "page" | "embed";
  design?: ChatDesign;
  logoUrl?: string;
  welcomeMessage?: string;
  source?: "widget" | "hosted" | "domain" | "chat";
  host?: string;
}) {
  const embedded = variant === "embed";
  const radius = bubbleRadius(design.bubbleStyle);
  const sendStyle = sendButtonStyle(design);
  const assistantBubbleStyle: React.CSSProperties = {
    borderRadius: radius,
    borderTopLeftRadius: Math.min(radius, 6),
  };
  const userBubbleStyle: React.CSSProperties = {
    ...brandGradient,
    borderRadius: radius,
    borderTopRightRadius: Math.min(radius, 6),
  };
  const surfaceStyle = chatSurfaceStyle(design.surface);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [quotaReached, setQuotaReached] = useState(false);

  const [leadOpen, setLeadOpen] = useState(false);
  const [leadSent, setLeadSent] = useState(false);
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadMessage, setLeadMessage] = useState("");
  const [leadPending, setLeadPending] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string }>({});
  const [bookedLead, setBookedLead] = useState<{ name: string; email: string } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const sessionIdRef = useRef<string | null>(null);

  function getSessionId() {
    if (!sessionIdRef.current) {
      sessionIdRef.current = newSessionId();
    }
    return sessionIdRef.current;
  }

  const greeting =
    welcomeMessage.trim() ||
    agent.greeting.trim() ||
    `Hi! I'm ${agent.name || "your assistant"}. How can I help?`;
  const starters = agent.conversationQuestions.map((q) => q.trim()).filter(Boolean).slice(0, 4);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending, chatError]);

  useEffect(() => {
    if (leadOpen) nameRef.current?.focus();
  }, [leadOpen]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setChatError(null);
    const history: ChatTurn[] = [...messages, { role: "user", content: trimmed }];
    setMessages(history);
    setInput("");
    setSending(true);
    try {
      const res = await fetch(`/api/public/agents/${projectId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history,
          sessionId: getSessionId(),
          source,
          host,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.status === 402) {
        setMessages(history.slice(0, -1));
        setInput("");
        setQuotaReached(true);
        setLeadOpen(true);
        return;
      }
      if (!res.ok || !json?.ok) throw new Error(json?.error ?? "The assistant could not reply.");
      setMessages((prev) => [...prev, { role: "assistant", content: String(json.data.reply) }]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "The assistant could not reply. Please try again.";
      setChatError(message);
      setMessages(history.slice(0, -1));
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  }

  function resetChat() {
    setMessages([]);
    setInput("");
    setChatError(null);
    setQuotaReached(false);
    sessionIdRef.current = null;
  }

  async function submitLead(e: React.FormEvent) {
    e.preventDefault();
    if (leadPending) return;
    setLeadError(null);
    const errors: { name?: string; email?: string } = {};
    if (leadName.trim().length < 2) errors.name = "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail.trim())) {
      errors.email = "Enter a valid email address.";
    }
    setFieldErrors(errors);
    if (errors.name || errors.email) {
      if (errors.name) nameRef.current?.focus();
      return;
    }

    const transcript: ChatTurn[] = [
      ...(agent.greeting.trim() ? [{ role: "assistant" as const, content: greeting }] : []),
      ...messages,
    ];

    setLeadPending(true);
    try {
      const res = await fetch(`/api/public/agents/${projectId}/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: leadName.trim(),
          email: leadEmail.trim(),
          phone: leadPhone.trim(),
          message: leadMessage.trim(),
          transcript,
          sessionId: getSessionId(),
          source,
          host,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save your details.");
      setBookedLead({ name: leadName.trim(), email: leadEmail.trim() });
      setLeadSent(true);
      setLeadOpen(false);
      setLeadName("");
      setLeadEmail("");
      setLeadPhone("");
      setLeadMessage("");
      setFieldErrors({});
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save your details. Please try again.";
      setLeadError(message);
    } finally {
      setLeadPending(false);
    }
  }

  return (
    <div
      className={
        embedded ? "flex h-full min-h-0 flex-col p-3" : "brand-card p-4 sm:p-6"
      }
      style={{
        fontFamily: fontStack(design.font),
        backgroundColor: embedded ? "transparent" : design.panelBackground,
        borderColor: embedded ? "transparent" : design.borderColor,
        ...(embedded ? {} : { backgroundImage: "none" }),
      }}
    >
      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        aria-label="Chat with the assistant"
        className={
          embedded
            ? "min-h-0 flex-1 space-y-3 overflow-y-auto rounded-xl border border-white/10 bg-black/20 p-3"
            : "max-h-[60vh] min-h-56 space-y-3 overflow-y-auto rounded-xl border border-white/10 bg-black/20 p-4"
        }
        style={{
          backgroundColor: design.windowBackground,
          borderColor: design.borderColor,
          ...surfaceStyle,
        }}
      >
        <div className="flex items-start gap-2.5">
          {design.showAvatar && (
            <AssistantAvatar logoUrl={logoUrl} />
          )}
          <div
            className={`${design.showAvatar ? "max-w-[85%]" : "max-w-[92%]"} whitespace-pre-wrap break-words border px-3.5 py-2.5 text-sm leading-relaxed`}
            style={{
              ...assistantBubbleStyle,
              backgroundColor: design.botBubbleBackground,
              borderColor: design.borderColor,
              color: design.textColor,
            }}
          >
            {greeting}
          </div>
        </div>

        {messages.map((message, index) =>
          message.role === "user" ? (
            <div key={index} className="flex items-start justify-end gap-2.5">
              <div
                className={`${design.showAvatar ? "max-w-[85%]" : "max-w-[92%]"} whitespace-pre-wrap break-words px-3.5 py-2.5 text-sm leading-relaxed text-white`}
                style={userBubbleStyle}
              >
                {message.content}
              </div>
              {design.showAvatar && (
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-300">
                  <User className="h-4 w-4" />
                </span>
              )}
            </div>
          ) : (
            <div key={index} className="flex items-start gap-2.5">
              {design.showAvatar && (
                <AssistantAvatar logoUrl={logoUrl} />
              )}
              <div
                className={`${design.showAvatar ? "max-w-[85%]" : "max-w-[92%]"} whitespace-pre-wrap break-words border px-3.5 py-2.5 text-sm leading-relaxed`}
                style={{
                  ...assistantBubbleStyle,
                  backgroundColor: design.botBubbleBackground,
                  borderColor: design.borderColor,
                  color: design.textColor,
                }}
              >
                {message.content}
              </div>
            </div>
          ),
        )}

        {sending && (
          <div className="flex items-start gap-2.5">
            {design.showAvatar && (
              <AssistantAvatar logoUrl={logoUrl} />
            )}
            <div
              className="flex items-center gap-2 border px-3.5 py-2.5 text-sm"
              style={{
                ...assistantBubbleStyle,
                backgroundColor: design.botBubbleBackground,
                borderColor: design.borderColor,
                color: design.textColor,
                opacity: 0.7,
              }}
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Typing…
            </div>
          </div>
        )}
      </div>

      <div className={embedded ? "shrink-0 space-y-0" : "contents"}>
      {chatError && !quotaReached && (
        <div
          className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          role="alert"
        >
          {chatError}
        </div>
      )}

      {quotaReached && (
        <div
          className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200"
          role="status"
        >
          This assistant can&apos;t take new chats right now. Leave your details below and the team
          will follow up with you.
        </div>
      )}

      {messages.length === 0 && !sending && !quotaReached && starters.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {starters.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => void sendMessage(question)}
              className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 transition hover:bg-emerald-500/20"
            >
              {question}
            </button>
          ))}
        </div>
      )}

      {leadSent && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Thanks! Your details were sent — the team
          will follow up.
        </div>
      )}

      {leadSent && bookingEnabled && bookedLead ? (
        <BookingPanel projectId={projectId} name={bookedLead.name} email={bookedLead.email} />
      ) : null}

      {!leadSent && !leadOpen && (
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
          style={{ borderColor: design.borderColor }}
        >
          <p className="text-xs text-zinc-400">Want a person to follow up with you?</p>
          <button
            type="button"
            onClick={() => setLeadOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
          >
            <UserPlus className="h-3.5 w-3.5" /> Share your details
          </button>
        </div>
      )}

      {leadOpen && (
        <form
          onSubmit={submitLead}
          className="mt-4 space-y-4 rounded-xl border p-4"
          style={{ borderColor: design.borderColor }}
          noValidate
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Share your details</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Your chat stays attached so the team has context.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLeadOpen(false);
                setLeadError(null);
                setFieldErrors({});
              }}
              aria-label="Close details form"
              className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lead-name" className="mb-1.5 block text-xs text-zinc-400">
                Name
              </label>
              <input
                id="lead-name"
                ref={nameRef}
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                autoComplete="name"
                maxLength={120}
                disabled={leadPending}
                aria-invalid={fieldErrors.name ? true : undefined}
                className={inputClass}
                placeholder="Your name"
              />
              {fieldErrors.name && <p className="mt-1 text-xs text-red-300">{fieldErrors.name}</p>}
            </div>
            <div>
              <label htmlFor="lead-email" className="mb-1.5 block text-xs text-zinc-400">
                Email
              </label>
              <input
                id="lead-email"
                type="email"
                value={leadEmail}
                onChange={(e) => setLeadEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
                maxLength={200}
                disabled={leadPending}
                aria-invalid={fieldErrors.email ? true : undefined}
                className={inputClass}
                placeholder="you@example.com"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-red-300">{fieldErrors.email}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lead-phone" className="mb-1.5 block text-xs text-zinc-400">
                Phone <span className="text-zinc-600">(optional)</span>
              </label>
              <input
                id="lead-phone"
                type="tel"
                value={leadPhone}
                onChange={(e) => setLeadPhone(e.target.value)}
                autoComplete="tel"
                inputMode="tel"
                maxLength={60}
                disabled={leadPending}
                className={inputClass}
                placeholder="+1 555 000 0000"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lead-message" className="mb-1.5 block text-xs text-zinc-400">
                Anything else? <span className="text-zinc-600">(optional)</span>
              </label>
              <textarea
                id="lead-message"
                rows={3}
                value={leadMessage}
                onChange={(e) => setLeadMessage(e.target.value)}
                maxLength={2000}
                disabled={leadPending}
                className={inputClass}
                placeholder="Tell us what you need"
              />
            </div>
          </div>

          {leadError && (
            <p
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
              role="alert"
            >
              {leadError}
            </p>
          )}

          <button
            type="submit"
            disabled={leadPending}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            style={brandGradient}
          >
            {leadPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {leadPending ? "Sending…" : "Send details"}
          </button>
        </form>
      )}

      {!quotaReached && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="mt-4 flex items-end gap-2"
        >
          <label htmlFor={`public-agent-input-${projectId}`} className="sr-only">
            Message
          </label>
          <input
            id={`public-agent-input-${projectId}`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message…"
            maxLength={2000}
            autoComplete="off"
            disabled={sending}
            className="min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 text-sm outline-none transition placeholder:text-current placeholder:opacity-50 focus:ring-2 focus:ring-emerald-500/15 disabled:opacity-60"
            style={{
              backgroundColor: design.inputBackground,
              borderColor: design.borderColor,
              color: design.inputText,
            }}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium disabled:opacity-50"
            style={sendStyle}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span className="hidden sm:inline">{sending ? "Sending…" : "Send"}</span>
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={resetChat}
              disabled={sending}
              aria-label="Start a new chat"
              title="Start a new chat"
              className="rounded-xl border p-2.5 text-zinc-400 transition hover:border-emerald-500/40 hover:text-white disabled:opacity-50"
              style={{ borderColor: design.borderColor }}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </form>
      )}
      {design.showDisclaimer && design.disclaimerText.trim() ? (
        <p className="mt-2 text-xs" style={{ color: design.textColor, opacity: 0.6 }}>
          {design.disclaimerText}
        </p>
      ) : null}
      </div>
    </div>
  );
}

type AvailabilitySlot = { start: string; end: string; date: string };
type Availability = {
  available: boolean;
  reason?: string;
  timezone: string;
  durationMinutes: number;
  slots: AvailabilitySlot[];
};

function BookingPanel({
  projectId,
  name,
  email,
}: {
  projectId: number;
  name: string;
  email: string;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Availability | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmed, setConfirmed] = useState<{ startAt: string; timezone: string } | null>(null);

  const timeZone = data?.timezone || "UTC";

  const days = useMemo(() => {
    const seen: string[] = [];
    for (const slot of data?.slots ?? []) {
      if (!seen.includes(slot.date)) seen.push(slot.date);
    }
    return seen;
  }, [data]);

  const daySlots = useMemo(
    () => (data?.slots ?? []).filter((slot) => slot.date === day),
    [data, day],
  );

  function formatDay(dateKey: string) {
    const [year, month, dayOfMonth] = dateKey.split("-").map(Number);
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone,
    }).format(new Date(Date.UTC(year, month - 1, dayOfMonth, 12)));
  }

  function formatTime(value: string) {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
    }).format(new Date(value));
  }

  async function openBooking() {
    setOpen(true);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/agents/${projectId}/availability`);
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load available times.");
      const payload = json.data as Availability;
      setData(payload);
      setDay(payload.slots[0]?.date ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load available times.");
    } finally {
      setLoading(false);
    }
  }

  async function confirmBooking() {
    if (!selected || pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/agents/${projectId}/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, startAt: selected }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not confirm the booking.");
      setConfirmed({ startAt: json.data.booking.startAt, timezone: json.data.booking.timezone });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm the booking.");
      setSelected(null);
      void openBooking();
    } finally {
      setPending(false);
    }
  }

  if (confirmed) {
    return (
      <div
        className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        aria-live="polite"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          You&apos;re booked for{" "}
          {new Intl.DateTimeFormat("en-GB", {
            dateStyle: "full",
            timeStyle: "short",
            timeZone: confirmed.timezone,
          }).format(new Date(confirmed.startAt))}
          . A calendar invite is on its way to {email}.
        </span>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
        <p className="text-xs text-zinc-400">Prefer to talk live? Pick a time that works for you.</p>
        <button
          type="button"
          onClick={() => void openBooking()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
        >
          <CalendarClock className="h-3.5 w-3.5" /> Book a call
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <div>
            <h2 className="text-sm font-semibold text-white">Book a call</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Times are shown in {timeZone.replace(/_/g, " ")}
              {data ? ` · ${data.durationMinutes} min` : ""}.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setSelected(null);
            setError(null);
          }}
          aria-label="Close booking"
          className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking the calendar…
        </p>
      ) : error ? (
        <p className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {error}
        </p>
      ) : days.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-400">
          No open times in the next couple of weeks. Share your details above and the team will
          reach out to schedule.
        </p>
      ) : (
        <>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {days.map((dateKey) => (
              <button
                key={dateKey}
                type="button"
                onClick={() => {
                  setDay(dateKey);
                  setSelected(null);
                }}
                className={`min-h-[38px] shrink-0 rounded-lg border px-3 py-1.5 text-xs transition ${
                  day === dateKey
                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-100"
                    : "border-white/10 text-zinc-400 hover:border-emerald-500/30 hover:text-white"
                }`}
              >
                {formatDay(dateKey)}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {daySlots.map((slot) => (
              <button
                key={slot.start}
                type="button"
                onClick={() => setSelected(slot.start)}
                aria-pressed={selected === slot.start}
                className={`min-h-[40px] rounded-lg border px-2 py-1.5 text-xs transition ${
                  selected === slot.start
                    ? "border-emerald-500 bg-emerald-500/20 text-white"
                    : "border-white/10 text-zinc-300 hover:border-emerald-500/40 hover:bg-white/5"
                }`}
              >
                {formatTime(slot.start)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void confirmBooking()}
            disabled={!selected || pending}
            className="mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            style={brandGradient}
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CalendarClock className="h-4 w-4" />
            )}
            {selected ? `Confirm ${formatTime(selected)}` : "Pick a time"}
          </button>
        </>
      )}
    </div>
  );
}
