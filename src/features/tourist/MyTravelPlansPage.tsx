import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Mail,
  Phone,
  Users,
  XCircle,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/formatters";
import { FoodBadge } from "@/components/FoodBadge";
import type { Booking, BookingStatus } from "@/types";

type StatusFilter = "ALL" | BookingStatus;

export function MyTravelPlansPage() {
  const [searchParams] = useSearchParams();
  const newlyBookedRef = searchParams.get("booked");
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");

  const {
    data: bookings = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["my-bookings"],
    queryFn: async () => {
      const res = await api.get<Booking[]>("/bookings/");
      return res.data;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (bookingId: number) => {
      const res = await api.patch<Booking>(`/bookings/${bookingId}/cancel/`);
      return res.data;
    },
    onSuccess: () => {
      setConfirmCancelId(null);
      setActionError("");
      queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
    },
    onError: (err) => {
      setActionError(extractApiError(err, "Could not cancel this trip."));
    },
  });

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const statusPill = (status: BookingStatus) => {
    if (status === "CONFIRMED") {
      return "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300";
    }
    if (status === "COMPLETED") {
      return "border border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-700/60 dark:bg-[#172530] dark:text-sky-300";
    }
    return "border border-line bg-subtle text-ink-secondary";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            My Travel Plans
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Track confirmed Indian trips, agency contacts, meal plans, and day-wise itineraries.
          </p>
        </div>

        <Link
          to="/explore"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink"
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
          <span>Plan Another Trip</span>
        </Link>
      </div>

      {newlyBookedRef && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-200"
        >
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300"
            aria-hidden="true"
          />
          <div className="text-sm">
            <p className="font-semibold">
              Trip confirmed. Booking reference:{" "}
              <span className="font-mono tabular-nums">{newlyBookedRef}</span>
            </p>
            <p className="mt-0.5 text-emerald-800 dark:text-emerald-300">
              Your reservation has been synced directly to the travel agency&apos;s passenger
              manifest.
            </p>
          </div>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
        >
          {actionError}
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter bookings by status">
        {(["ALL", "CONFIRMED", "COMPLETED", "CANCELLED"] as StatusFilter[]).map((st) => (
          <button
            key={st}
            type="button"
            aria-pressed={statusFilter === st}
            onClick={() => setStatusFilter(st)}
            className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors duration-150 ${
              statusFilter === st
                ? "bg-ink text-canvas"
                : "border border-control bg-card text-ink-secondary hover:bg-subtle hover:text-ink"
            }`}
          >
            {st === "ALL" ? (
              <span>
                All Plans (<span className="font-mono tabular-nums">{bookings.length}</span>)
              </span>
            ) : (
              st
            )}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-xl border border-line bg-card" />
          ))}
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-700/60 dark:bg-[#2B1A19]"
        >
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {extractApiError(error, "Could not load your travel plans.")}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <div className="rounded-xl border border-line bg-card p-8 text-center sm:p-12">
          <p className="text-base font-semibold text-ink">No travel plans found</p>
          <p className="mt-1 text-sm text-ink-secondary">
            {statusFilter === "ALL"
              ? "Browse destinations to compare regional agencies and book a trip."
              : `No bookings with status ${statusFilter}.`}
          </p>
          <Link
            to="/explore"
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            Browse Destinations
          </Link>
        </div>
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <div className="space-y-4">
          {filtered.map((booking) => {
            const isExpanded = expandedId === booking.id;
            const isConfirmingCancel = confirmCancelId === booking.id;

            return (
              <div
                key={booking.id}
                className="overflow-hidden rounded-xl border border-line bg-card"
              >
                <div className="flex flex-col justify-between gap-5 p-5 sm:p-6 lg:flex-row">
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold tabular-nums text-ink-secondary">
                        {booking.booking_ref}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusPill(
                          booking.status
                        )}`}
                      >
                        {booking.status}
                      </span>
                      <FoodBadge value={booking.selected_food} />
                    </div>

                    <div>
                      <h2 className="text-lg font-semibold text-ink sm:text-xl">
                        {booking.package_title_snapshot}
                      </h2>
                      <p className="mt-0.5 text-sm font-medium text-accent-link">
                        {booking.destination_name_snapshot}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        <span>
                          <strong className="font-semibold text-ink">Departure:</strong>{" "}
                          <span className="font-mono tabular-nums">
                            {formatDate(booking.start_date)}
                          </span>{" "}
                          ({booking.travel_month})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        {booking.days_snapshot} Days / {booking.nights_snapshot} Nights
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        <Users className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        {booking.num_travelers}{" "}
                        {booking.num_travelers === 1 ? "Traveler" : "Travelers"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-line bg-subtle px-3.5 py-2.5 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                        <Building2
                          className="h-3.5 w-3.5 shrink-0 text-accent-link"
                          aria-hidden="true"
                        />
                        {booking.agency_name_snapshot}
                      </span>
                      {booking.agency_email && (
                        <span className="inline-flex min-w-0 items-center gap-1 break-all">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                          <span className="font-mono">{booking.agency_email}</span>
                        </span>
                      )}
                      {booking.agency_phone && (
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                          {booking.agency_phone}
                        </span>
                      )}
                    </div>

                    {booking.special_requests && (
                      <p className="text-xs italic text-ink-muted">
                        Note: &ldquo;{booking.special_requests}&rdquo;
                      </p>
                    )}
                  </div>

                  {/* Right Price & Actions */}
                  <div className="flex flex-col justify-between border-t border-line pt-4 lg:w-64 lg:shrink-0 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                    <div className="space-y-1 text-xs text-ink-secondary">
                      <p className="font-semibold text-ink-muted">Total trip cost</p>
                      <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                        {formatINR(booking.total_amount)}
                      </p>
                      <p className="font-mono tabular-nums">
                        Subtotal: {formatINR(booking.subtotal_amount)} + GST:{" "}
                        {formatINR(booking.tax_amount)}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-col gap-2">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedId(isExpanded ? null : booking.id)}
                        className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
                      >
                        {isExpanded ? (
                          <>
                            <span>Hide Itinerary</span>
                            <ChevronUp className="h-4 w-4" aria-hidden="true" />
                          </>
                        ) : (
                          <>
                            <span>View Day-Wise Itinerary</span>
                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                          </>
                        )}
                      </button>

                      {booking.status === "CONFIRMED" && !isConfirmingCancel && (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(booking.id)}
                          className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 transition-colors duration-150 hover:bg-red-100 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300 dark:hover:bg-[#3A2220]"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Cancel Trip</span>
                        </button>
                      )}

                      {isConfirmingCancel && (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center dark:border-red-700/60 dark:bg-[#2B1A19]">
                          <p className="text-xs font-semibold text-red-800 dark:text-red-300">
                            Confirm cancellation?
                          </p>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              disabled={cancelMutation.isPending}
                              onClick={() => cancelMutation.mutate(booking.id)}
                              className="min-h-10 flex-1 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-red-800 disabled:opacity-50"
                            >
                              {cancelMutation.isPending ? "Cancelling..." : "Yes, Cancel"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="min-h-10 flex-1 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
                            >
                              Keep
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {isExpanded && booking.itinerary_days && booking.itinerary_days.length > 0 && (
                  <div className="border-t border-line bg-subtle p-5 sm:p-6">
                    {booking.inns_summary && (
                      <p className="mb-4 flex items-start gap-1.5 text-xs text-ink-secondary">
                        <BedDouble
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent-link"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-semibold text-ink">Inns Included:</strong>{" "}
                          {booking.inns_summary}
                        </span>
                      </p>
                    )}
                    <div className="grid gap-3 md:grid-cols-2">
                      {booking.itinerary_days.map((dayItem) => (
                        <div
                          key={dayItem.day}
                          className="rounded-lg border border-line bg-card p-3.5 text-xs"
                        >
                          <p className="font-semibold text-ink">{dayItem.title}</p>
                          <p className="mt-1 text-ink-secondary">
                            {dayItem.places_visited.join(" · ")}
                          </p>
                          <p className="mt-2 text-ink-muted">
                            <strong className="font-semibold text-ink-secondary">Stay:</strong>{" "}
                            {dayItem.inn_name} ·{" "}
                            <strong className="font-semibold text-ink-secondary">Meals:</strong>{" "}
                            {dayItem.meals}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
