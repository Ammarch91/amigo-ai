"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  CircleAlert,
  Loader2,
  RotateCw,
  X,
} from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";

type Booking = {
  id: number;
  leadId: number | null;
  name: string;
  email: string;
  notes: string;
  startAt: string;
  endAt: string;
  timezone: string;
  status: string;
  createdAt: string;
};

type Slot = { start: string; end: string; date: string };
type Availability = {
  available: boolean;
  reason?: string;
  timezone: string;
  durationMinutes: number;
  slots: Slot[];
};

function formatWhen(value: string, timeZone?: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(value));
}

function formatDay(dateKey: string, timeZone: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone,
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function formatTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(value));
}

export function BookingManager({ projectId }: { projectId: number }) {
  const confirm = useConfirm();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  const [rescheduleId, setRescheduleId] = useState<number | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);

  const apiBase = `/api/account/projects/${projectId}/bookings`;

  const load = useCallback(async () => {
    try {
      const res = await fetch(apiBase, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load bookings.");
      setBookings(json.data.bookings as Booking[]);
      setNow(Date.now());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load bookings.");
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch(apiBase, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load bookings.");
        if (active) {
          setBookings(json.data.bookings as Booking[]);
          setNow(Date.now());
          setError(null);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load bookings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [apiBase]);

  const upcoming = useMemo(
    () =>
      bookings
        .filter((booking) => booking.status === "confirmed" && new Date(booking.startAt).getTime() >= now)
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()),
    [bookings, now],
  );
  const past = useMemo(
    () =>
      bookings
        .filter((booking) => booking.status !== "confirmed" || new Date(booking.startAt).getTime() < now)
        .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime()),
    [bookings, now],
  );

  const days = useMemo(() => {
    const seen: string[] = [];
    for (const slot of availability?.slots ?? []) {
      if (!seen.includes(slot.date)) seen.push(slot.date);
    }
    return seen;
  }, [availability]);

  const daySlots = useMemo(
    () => (availability?.slots ?? []).filter((slot) => slot.date === day),
    [availability, day],
  );

  async function cancelBooking(booking: Booking) {
    const confirmed = await confirm({
      title: "Cancel this booking?",
      description: "The Google Calendar event will be removed too. This cannot be undone.",
      confirmLabel: "Cancel booking",
      cancelLabel: "Keep booking",
      tone: "danger",
    });
    if (!confirmed) return;
    setBusyId(booking.id);
    try {
      const res = await fetch(`${apiBase}/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not cancel the booking.");
      toast.success(
        json.data.calendarSynced ? "Booking cancelled and calendar event removed" : "Booking cancelled",
      );
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not cancel the booking.");
    } finally {
      setBusyId(null);
    }
  }

  async function openReschedule(booking: Booking) {
    setRescheduleId(booking.id);
    setAvailability(null);
    setDay(null);
    setSelected(null);
    setSlotsError(null);
    setSlotsLoading(true);
    try {
      const res = await fetch(`${apiBase}/availability`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load open times.");
      const data = json.data as Availability;
      setAvailability(data);
      setDay(data.slots?.[0]?.date ?? null);
      if (!data.available) {
        setSlotsError(
          data.reason === "booking_disabled"
            ? "Turn calendar booking on to reschedule."
            : "Open times aren't available right now.",
        );
      }
    } catch (err) {
      setSlotsError(err instanceof Error ? err.message : "Could not load open times.");
    } finally {
      setSlotsLoading(false);
    }
  }

  async function moveBooking(booking: Booking) {
    if (!selected || moving) return;
    setMoving(true);
    try {
      const res = await fetch(`${apiBase}/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startAt: selected }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not move the booking.");
      toast.success("Booking moved and calendar updated");
      setRescheduleId(null);
      setSelected(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not move the booking.");
    } finally {
      setMoving(false);
    }
  }

  if (loading) {
    return (
      <div className="brand-card p-6 text-sm text-zinc-400">
        <span className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading bookings…
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="brand-card p-6">
        <p className="flex items-center gap-2 text-sm text-red-400">
          <CircleAlert className="h-4 w-4" /> {error}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load();
          }}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
        >
          <RotateCw className="h-3.5 w-3.5" /> Try again
        </button>
      </div>
    );
  }

  return (
    <div className="brand-card p-6">
      <div className="flex items-center gap-2">
        <CalendarClock className="h-4 w-4 text-emerald-300" />
        <h3 className="text-sm font-semibold text-white">Bookings</h3>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-zinc-300">
          {upcoming.length} upcoming
        </span>
      </div>

      {bookings.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-400">
          No bookings yet. They appear here as soon as a visitor picks a slot in your published chat.
        </p>
      ) : (
        <>
          {upcoming.length > 0 && (
            <ul className="mt-4 divide-y divide-white/5">
              {upcoming.map((booking) => (
                <li key={booking.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-zinc-200">
                        {booking.name}{" "}
                        <span className="text-zinc-500">· {booking.email}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {formatWhen(booking.startAt, booking.timezone)} ({booking.timezone.replace(/_/g, " ")})
                      </p>
                      {booking.notes ? (
                        <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{booking.notes}</p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          rescheduleId === booking.id
                            ? setRescheduleId(null)
                            : void openReschedule(booking)
                        }
                        disabled={busyId === booking.id}
                        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5 disabled:opacity-50"
                      >
                        {rescheduleId === booking.id ? "Close" : "Reschedule"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void cancelBooking(booking)}
                        disabled={busyId === booking.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 transition hover:bg-red-500/10 disabled:opacity-50"
                      >
                        {busyId === booking.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                        Cancel
                      </button>
                    </div>
                  </div>

                  {rescheduleId === booking.id && (
                    <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-4">
                      {slotsLoading ? (
                        <p className="flex items-center gap-2 text-xs text-zinc-400">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading open times…
                        </p>
                      ) : slotsError ? (
                        <p className="text-xs text-red-300">{slotsError}</p>
                      ) : days.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          No open times right now. Add availability in your Google settings.
                        </p>
                      ) : (
                        <>
                          <div className="flex gap-2 overflow-x-auto pb-1">
                            {days.map((dateKey) => (
                              <button
                                key={dateKey}
                                type="button"
                                onClick={() => {
                                  setDay(dateKey);
                                  setSelected(null);
                                }}
                                className={`min-h-[34px] shrink-0 rounded-lg border px-2.5 py-1 text-xs transition ${
                                  day === dateKey
                                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-100"
                                    : "border-white/10 text-zinc-400 hover:text-white"
                                }`}
                              >
                                {formatDay(dateKey, availability?.timezone ?? "UTC")}
                              </button>
                            ))}
                          </div>
                          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                            {daySlots.map((slot) => (
                              <button
                                key={slot.start}
                                type="button"
                                onClick={() => setSelected(slot.start)}
                                aria-pressed={selected === slot.start}
                                className={`min-h-[34px] rounded-lg border px-2 py-1 text-xs transition ${
                                  selected === slot.start
                                    ? "border-emerald-500 bg-emerald-500/20 text-white"
                                    : "border-white/10 text-zinc-300 hover:border-emerald-500/40"
                                }`}
                              >
                                {formatTime(slot.start, availability?.timezone ?? "UTC")}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => void moveBooking(booking)}
                            disabled={!selected || moving}
                            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-700 to-teal-700 px-3.5 py-2 text-xs font-medium text-white disabled:opacity-50"
                          >
                            {moving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                            {selected
                              ? `Move to ${formatTime(selected, availability?.timezone ?? "UTC")}`
                              : "Pick a new time"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {past.length > 0 && (
            <details className="mt-3 border-t border-white/10 pt-3">
              <summary className="cursor-pointer text-xs text-zinc-400">
                Earlier and cancelled ({past.length})
              </summary>
              <ul className="mt-2 space-y-2">
                {past.map((booking) => (
                  <li key={booking.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-zinc-400">
                      {booking.name} · {booking.email}
                    </span>
                    <span className="flex items-center gap-2 text-zinc-500">
                      {formatWhen(booking.startAt, booking.timezone)}
                      <span
                        className={`rounded-full px-2 py-0.5 ${
                          booking.status === "cancelled"
                            ? "bg-red-500/15 text-red-300"
                            : "bg-white/10 text-zinc-400"
                        }`}
                      >
                        {booking.status}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
