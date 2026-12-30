import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui-blocks";
import { AdminBookingCancel } from "@/components/admin/admin-booking-cancel";
import { listAllBookingsGrouped } from "@/lib/google";

export const metadata = { title: "Bookings — Admin" };

function formatWhen(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(value);
}

export default async function AdminBookingsPage() {
  const { rows, upcoming, history } = await listAllBookingsGrouped();

  return (
    <div>
      <PageHeader
        title="Bookings"
        description="Calls booked by visitors through published assistants, synced with Google Calendar."
      />

      {rows.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="When a customer enables calendar booking on a published assistant, booked calls appear here."
        />
      ) : (
        <div className="space-y-6">
          <section>
            <div className="mb-3 flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-violet-300" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Upcoming ({upcoming.length})
              </h2>
            </div>
            {upcoming.length === 0 ? (
              <div className="brand-card p-6 text-sm text-zinc-400">No upcoming bookings.</div>
            ) : (
              <ul className="space-y-3">
                {upcoming.map(({ booking, projectTitle, customerEmail }) => (
                  <li key={booking.id} className="brand-card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">
                          {booking.name} <span className="text-zinc-500">· {booking.email}</span>
                        </p>
                        <p className="mt-1 text-sm text-zinc-300">
                          {formatWhen(booking.startAt, booking.timezone)}{" "}
                          <span className="text-xs text-zinc-500">
                            ({booking.timezone.replace(/_/g, " ")})
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                          {projectTitle ?? "Assistant"}
                          {customerEmail ? ` · ${customerEmail}` : ""}
                        </p>
                        {booking.notes ? (
                          <p className="mt-2 max-w-2xl text-xs text-zinc-400">{booking.notes}</p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        {booking.leadId ? (
                          <Link
                            href={`/admin/leads/${booking.leadId}`}
                            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-white transition hover:bg-white/5"
                          >
                            View lead
                          </Link>
                        ) : null}
                        <AdminBookingCancel bookingId={booking.id} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {history.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Earlier and cancelled ({history.length})
              </h2>
              <div className="brand-card divide-y divide-white/5 px-5">
                {history.map(({ booking, projectTitle }) => (
                  <div
                    key={booking.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <span className="text-zinc-300">
                      {booking.name} <span className="text-zinc-500">· {booking.email}</span>
                    </span>
                    <span className="flex items-center gap-3 text-xs text-zinc-500">
                      {formatWhen(booking.startAt, booking.timezone)}
                      <span className="text-zinc-600">{projectTitle}</span>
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
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
