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
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    }
    if (status === "COMPLETED") {
      return "bg-sky-50 text-sky-700 ring-1 ring-sky-200";
    }
    return "bg-stone-100 text-slate-500 ring-1 ring-stone-200";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D95D39]">
            Traveler Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            My Travel Plans
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your booked Indian trips, agency contacts, meal plans, and full day-wise
            itineraries.
          </p>
        </div>

        <Link
          to="/explore"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#D95D39]"
        >
          <Compass className="h-4 w-4" />
          Plan Another Trip
        </Link>
      </div>

      {/* Newly Confirmed Banner */}
      {newlyBookedRef && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div className="text-sm">
            <p className="font-bold">Trip confirmed! Booking Reference: {newlyBookedRef}</p>
            <p className="mt-0.5 text-emerald-800">
              Your reservation has been synced directly to the travel agency&apos;s passenger
              manifest.
            </p>
          </div>
        </div>
      )}

      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["ALL", "CONFIRMED", "COMPLETED", "CANCELLED"] as StatusFilter[]).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              statusFilter === st
                ? "bg-slate-900 text-white"
                : "border border-stone-200 bg-white text-slate-600 hover:bg-stone-100"
            }`}
          >
            {st === "ALL" ? `All Plans (${bookings.length})` : st}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-stone-200 bg-white" />
          ))}
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {extractApiError(error, "Could not load your travel plans.")}
        </div>
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-900">No travel plans found</p>
          <p className="mt-1 text-sm text-slate-500">
            Explore our 10 curated destinations across India and book with a regional agency.
          </p>
          <Link
            to="/explore"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#c24e2c]"
          >
            Explore Destinations
          </Link>
        </div>
      )}

      {/* Booking Cards */}
      {!isLoading && !isError && filtered.length > 0 && (
        <div className="space-y-4">
          {filtered.map((booking) => {
            const isExpanded = expandedId === booking.id;
            const isConfirmingCancel = confirmCancelId === booking.id;

            return (
              <div
                key={booking.id}
                className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs"
              >
                <div className="flex flex-col justify-between gap-6 p-6 lg:flex-row">
                  <div className="flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">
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
                      <h2 className="text-xl font-bold text-slate-900">
                        {booking.package_title_snapshot}
                      </h2>
                      <p className="mt-0.5 text-sm font-medium text-[#D95D39]">
                        {booking.destination_name_snapshot}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <strong>Departure:</strong> {formatDate(booking.start_date)} (
                        {booking.travel_month})
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {booking.days_snapshot} Days / {booking.nights_snapshot} Nights
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {booking.num_travelers}{" "}
                        {booking.num_travelers === 1 ? "Traveler" : "Travelers"}
                      </span>
                    </div>

                    {/* Agency Info */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-slate-700 ring-1 ring-stone-200/80">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                        <Building2 className="h-3.5 w-3.5 text-[#D95D39]" />
                        {booking.agency_name_snapshot}
                      </span>
                      {booking.agency_email && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Mail className="h-3.5 w-3.5" />
                          {booking.agency_email}
                        </span>
                      )}
                      {booking.agency_phone && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Phone className="h-3.5 w-3.5" />
                          {booking.agency_phone}
                        </span>
                      )}
                    </div>

                    {booking.special_requests && (
                      <p className="text-xs italic text-slate-500">
                        Note: &ldquo;{booking.special_requests}&rdquo;
                      </p>
                    )}
                  </div>

                  {/* Right Price & Actions */}
                  <div className="flex flex-col justify-between border-t border-stone-100 pt-4 lg:w-64 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                    <div className="space-y-1 text-xs text-slate-500">
                      <p className="font-semibold uppercase tracking-wider text-slate-400">
                        Total Trip Cost
                      </p>
                      <p className="text-2xl font-bold text-slate-900">
                        {formatINR(booking.total_amount)}
                      </p>
                      <p>
                        Subtotal: {formatINR(booking.subtotal_amount)} + GST:{" "}
                        {formatINR(booking.tax_amount)}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : booking.id)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-stone-100"
                      >
                        {isExpanded ? (
                          <>
                            Hide Itinerary
                            <ChevronUp className="h-4 w-4" />
                          </>
                        ) : (
                          <>
                            View Day-Wise Itinerary
                            <ChevronDown className="h-4 w-4" />
                          </>
                        )}
                      </button>

                      {booking.status === "CONFIRMED" && !isConfirmingCancel && (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(booking.id)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                        >
                          <XCircle className="h-4 w-4" />
                          Cancel Trip
                        </button>
                      )}

                      {isConfirmingCancel && (
                        <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-center">
                          <p className="text-[11px] font-semibold text-red-800">
                            Confirm cancellation?
                          </p>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              disabled={cancelMutation.isPending}
                              onClick={() => cancelMutation.mutate(booking.id)}
                              className="flex-1 rounded-lg bg-red-600 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              {cancelMutation.isPending ? "..." : "Yes, Cancel"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="flex-1 rounded-lg bg-white py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-stone-300"
                            >
                              Keep
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expandable Day-Wise Itinerary */}
                {isExpanded && booking.itinerary_days && booking.itinerary_days.length > 0 && (
                  <div className="border-t border-stone-200 bg-[#FAF9F6] px-6 py-5">
                    {booking.inns_summary && (
                      <p className="mb-4 flex items-center gap-1.5 text-xs text-slate-700">
                        <BedDouble className="h-4 w-4 text-[#D95D39]" />
                        <strong>Inns Included:</strong> {booking.inns_summary}
                      </p>
                    )}
                    <div className="grid gap-3 md:grid-cols-2">
                      {booking.itinerary_days.map((dayItem) => (
                        <div
                          key={dayItem.day}
                          className="rounded-xl border border-stone-200 bg-white p-3.5 text-xs"
                        >
                          <p className="font-bold text-slate-900">{dayItem.title}</p>
                          <p className="mt-1 text-slate-600">
                            {dayItem.places_visited.join(" • ")}
                          </p>
                          <p className="mt-2 text-slate-500">
                            <strong>Stay:</strong> {dayItem.inn_name} &nbsp;|&nbsp;{" "}
                            <strong>Meals:</strong> {dayItem.meals}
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