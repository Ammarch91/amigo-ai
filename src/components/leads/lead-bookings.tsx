import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { formatDateTime } from "@/lib/format";

type BookingSummary = {
  id: number;
  startAt: Date | string;
  endAt?: Date | string | null;
  timezone: string;
  status: string;
};

export function LeadBookings({
  bookings,
  manageHref,
}: {
  bookings: BookingSummary[];
  manageHref?: string;
}) {
  if (bookings.length === 0) return null;

  return (
    <div className="brand-card p-6">
      <div className="flex items-center gap-2">
        <CalendarClock className="h-4 w-4 text-emerald-300" />
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Bookings</h2>
      </div>
      <ul className="mt-4 space-y-3">
        {bookings.map((booking) => (
          <li key={booking.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-zinc-200">
              {formatDateTime(booking.startAt)}
              <span className="ml-2 text-xs text-zinc-500">
                {booking.timezone.replace(/_/g, " ")}
              </span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                booking.status === "confirmed"
                  ? "bg-emerald-500/15 text-emerald-300"
                  : booking.status === "cancelled"
                    ? "bg-red-500/15 text-red-300"
                    : "bg-white/10 text-zinc-400"
              }`}
            >
              {booking.status}
            </span>
          </li>
        ))}
      </ul>
      {manageHref ? (
        <p className="mt-3 text-xs text-zinc-500">
          Reschedule or cancel from{" "}
          <Link href={manageHref} className="text-emerald-300 hover:text-emerald-200">
            project integrations
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}
