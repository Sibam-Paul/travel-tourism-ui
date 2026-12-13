// src/features/tourist/MyTravelPlansPage.tsx
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  FileText,
  Smartphone,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/formatters";
import { FoodBadge } from "@/components/FoodBadge";
import { GPayPaymentModal } from "@/features/tourist/GPayPaymentModal";
import { PaymentReceiptModal } from "@/features/tourist/PaymentReceiptModal";
import type { Booking, BookingStatus } from "@/types";

type StatusFilter = "ALL" | BookingStatus;

function departureCountdown(days?: number): string {
  if (days === undefined || days === null) return "Scheduled";
  if (days > 1) return `Starts in ${days} days`;
  if (days === 1) return "Starts tomorrow";
  if (days === 0) return "Starts today";
  return "Awaiting agency check-in";
}

function TripProgressTrack({ booking }: { booking: Booking }) {
  if (booking.status === "CANCELLED" || booking.status === "PENDING_PAYMENT") return null;

  const isOngoing = booking.status === "ONGOING";
  const isCompleted = booking.status === "COMPLETED";

  const step1Done = isOngoing || isCompleted;
  const step2Done = isCompleted;
  const step2Active = isOngoing;
  const step3Done = isCompleted;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-subtle/60 px-4 py-3.5">
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                step1Done
                  ? "bg-emerald-600 dark:bg-emerald-400"
                  : "bg-accent ring-4 ring-accent/15"
              }`}
            />
            <span className="h-px flex-1 bg-line" />
          </div>
          <p className="text-xs font-medium text-ink">Will Begin</p>
          <p className="font-mono text-[11px] tabular-nums text-ink-muted">
            {booking.status === "CONFIRMED"
              ? departureCountdown(booking.days_until_departure)
              : formatDate(booking.start_date)}
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                step2Done
                  ? "bg-emerald-600 dark:bg-emerald-400"
                  : step2Active
                    ? "bg-amber-600 ring-4 ring-amber-500/20 dark:bg-amber-400"
                    : "bg-control"
              }`}
            />
            <span className="h-px flex-1 bg-line" />
          </div>
          <p
            className={`text-xs font-medium ${
              step2Active || step2Done ? "text-ink" : "text-ink-muted"
            }`}
          >
            Ongoing
          </p>
          <p className="font-mono text-[11px] tabular-nums text-ink-muted">
            {step2Active && booking.current_trip_day
              ? `Day ${booking.current_trip_day} of ${booking.days_snapshot}`
              : step2Done
                ? "Completed"
                : "On departure"}
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                step3Done ? "bg-sky-600 ring-4 ring-sky-500/15 dark:bg-sky-400" : "bg-control"
              }`}
            />
          </div>
          <p className={`text-xs font-medium ${step3Done ? "text-ink" : "text-ink-muted"}`}>
            Completed
          </p>
          <p className="font-mono text-[11px] tabular-nums text-ink-muted">
            {step3Done && booking.trip_completed_at
              ? formatDate(booking.trip_completed_at)
              : booking.end_date
                ? `Ends ${formatDate(booking.end_date)}`
                : "Post-trip"}
          </p>
        </div>
      </div>

      {booking.trip_status_note && (
        <p className="border-t border-line pt-2.5 text-xs text-ink-secondary">
          <span className="font-medium text-ink">Agency update:</span>{" "}
          {booking.trip_status_note}
        </p>
      )}
    </div>
  );
}

export function MyTravelPlansPage() {
  const [searchParams] = useSearchParams();
  const newlyBookedRef = searchParams.get("booked");
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [payModalBooking, setPayModalBooking] = useState<Booking | null>(null);
  const [receiptBookingId, setReceiptBookingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");

  const {
    data: bookings = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["my-bookings"],
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const list = query.state.data ?? [];
      const hasActive = list.some(
        (b) =>
          b.status === "PENDING_PAYMENT" ||
          b.status === "CONFIRMED" ||
          b.status === "ONGOING"
      );
      return hasActive ? 30_000 : false;
    },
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
      setConfirmCancelId(null);
      setActionError(extractApiError(err, "Could not cancel this trip."));
    },
  });

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const statusPill = (status: BookingStatus) => {
    if (status === "PENDING_PAYMENT") {
      return "border border-amber-700/25 bg-amber-50/85 text-amber-900 dark:border-amber-400/25 dark:bg-[#2A2316] dark:text-amber-200";
    }
    if (status === "CONFIRMED") {
      return "border border-emerald-700/20 bg-emerald-50/75 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300";
    }
    if (status === "ONGOING") {
      return "border border-amber-700/25 bg-amber-50/85 text-amber-900 dark:border-amber-400/25 dark:bg-[#2A2316] dark:text-amber-200";
    }
    if (status === "COMPLETED") {
      return "border border-sky-700/20 bg-sky-50/75 text-sky-800 dark:border-sky-400/20 dark:bg-[#172530] dark:text-sky-300";
    }
    return "border border-line bg-subtle text-ink-secondary";
  };

  const statusLabel = (status: BookingStatus) => {
    if (status === "PENDING_PAYMENT") return "Pending Payment";
    if (status === "CONFIRMED") return "Will Begin";
    if (status === "ONGOING") return "Ongoing";
    if (status === "COMPLETED") return "Completed";
    return "Cancelled";
  };

  return (
    <div className="animate-editorial-enter space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            My Travel Plans
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Live trip status, Google Pay split payments, official receipts, and itineraries.
          </p>
        </div>

        <Link
          to="/explore"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
        >
          <Compass className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Plan another trip</span>
        </Link>
      </div>

      {newlyBookedRef && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-700/25 bg-emerald-50/80 p-4 text-emerald-900 dark:border-emerald-400/25 dark:bg-[#192821] dark:text-emerald-200"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="text-sm">
            <p className="font-medium">
              Booking created. Reference{" "}
              <span className="font-mono tabular-nums">{newlyBookedRef}</span>
            </p>
            <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
              Complete your Google Pay transfer(s) so the agency can verify and confirm your trip.
            </p>
          </div>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-700/25 bg-red-50/80 px-4 py-3 text-sm text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
        >
          {actionError}
        </div>
      )}

      {/* Segmented Status Filter Track */}
      <div
        role="tablist"
        aria-label="Filter bookings by status"
        className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-well p-1"
      >
        {(
          ["ALL", "PENDING_PAYMENT", "CONFIRMED", "ONGOING", "COMPLETED", "CANCELLED"] as StatusFilter[]
        ).map((st) => {
          const isActive = statusFilter === st;
          const label = st === "ALL" ? "All plans" : statusLabel(st);
          const count =
            st === "ALL" ? bookings.length : bookings.filter((b) => b.status === st).length;

          return (
            <button
              key={st}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setStatusFilter(st)}
              className={`min-h-9 shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                isActive
                  ? "bg-elevated text-ink ring-1 ring-line"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {label}
              {count > 0 && (
                <span className="ml-1.5 font-mono tabular-nums text-ink-muted">{count}</span>
              )}
            </button>
          );
        })}
      </div>

      {isLoading && (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 rounded-2xl border border-line bg-subtle" />
          ))}
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-700/25 bg-red-50/80 p-6 text-center dark:border-red-400/25 dark:bg-[#291B1A]"
        >
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {extractApiError(error, "Could not load your travel plans.")}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <div className="rounded-2xl border border-line bg-card p-10 text-center">
          <p className="font-display text-xl font-normal text-ink">No travel plans found</p>
          <p className="mt-1 text-sm text-ink-secondary">
            {statusFilter === "ALL"
              ? "Compare regional agencies and book a trip to see it here."
              : `No ${statusLabel(statusFilter).toLowerCase()} bookings right now.`}
          </p>
          <Link
            to="/explore"
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            Browse destinations
          </Link>
        </div>
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <div className="space-y-4">
          {filtered.map((booking) => {
            const isExpanded = expandedId === booking.id;
            const isConfirmingCancel = confirmCancelId === booking.id;
            const canCancel =
              booking.can_cancel ??
              (booking.status === "CONFIRMED" || booking.status === "PENDING_PAYMENT");
            const paySummary = booking.payment_summary;
            const submittableBalance = Number(paySummary?.submittable_balance ?? 0);
            const remainingBalance = Number(paySummary?.remaining_balance ?? 0);
            const canSubmitPayment =
              paySummary?.can_submit_payment ??
              (submittableBalance > 0 &&
                booking.status !== "CANCELLED" &&
                booking.status !== "COMPLETED");
            const verifiedPaid = Number(paySummary?.verified_paid_amount ?? 0);
            const pendingAmt = Number(paySummary?.pending_verification_amount ?? 0);
            const rejectedPayment = (booking.payments ?? []).find((p) => p.status === "REJECTED");

            return (
              <article
                key={booking.id}
                className="overflow-hidden rounded-2xl border border-line bg-card"
              >
                <div className="flex flex-col justify-between gap-6 p-5 sm:p-6 lg:flex-row">
                  <div className="min-w-0 flex-1 space-y-3.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-medium tabular-nums text-ink-secondary">
                        {booking.booking_ref}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusPill(
                          booking.status
                        )}`}
                      >
                        {statusLabel(booking.status)}
                      </span>
                      <FoodBadge value={booking.selected_food} />
                    </div>

                    <div>
                      <h2 className="font-display text-2xl font-normal tracking-tight text-ink">
                        {booking.package_title_snapshot}
                      </h2>
                      <p className="mt-0.5 text-sm font-medium text-accent-link">
                        {booking.destination_name_snapshot}
                      </p>
                    </div>

                    {/* Live 3-stage Trip Progress (once confirmed) */}
                    <TripProgressTrack booking={booking} />

                    {/* Payment Settlement Strip (stays visible until balance is paid in full) */}
                    {booking.status !== "CANCELLED" &&
                      paySummary &&
                      (remainingBalance > 0 || pendingAmt > 0) && (
                        <div className="space-y-2 rounded-xl border border-amber-700/20 bg-amber-50/55 p-3.5 text-xs dark:border-amber-400/20 dark:bg-[#2A2316]/60">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-ink">
                              {booking.status === "PENDING_PAYMENT"
                                ? paySummary.payment_state === "AWAITING_VERIFICATION"
                                  ? "Initial payment submitted — awaiting agency verification"
                                  : "Pay any amount via Google Pay to confirm your booking"
                                : pendingAmt > 0 && submittableBalance <= 0
                                  ? "Final balance submitted — awaiting agency verification"
                                  : "Remaining balance due before trip completion"}
                            </span>
                            <span className="font-mono tabular-nums text-ink-secondary">
                              Paid {formatINR(verifiedPaid)} / {formatINR(booking.total_amount)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                            <span className="font-medium text-accent-link">
                              Due: {formatINR(remainingBalance)}
                            </span>
                            {pendingAmt > 0 && (
                              <span className="text-amber-900 dark:text-amber-200">
                                {formatINR(pendingAmt)} under verification
                              </span>
                            )}
                          </div>
                          {rejectedPayment && rejectedPayment.rejection_reason && (
                            <p className="text-red-700 dark:text-red-300">
                              Previous UTR rejected: {rejectedPayment.rejection_reason}
                            </p>
                          )}
                        </div>
                      )}

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-secondary">
                      <span>
                        Departure:{" "}
                        <span className="font-mono font-medium tabular-nums text-ink">
                          {formatDate(booking.start_date)}
                        </span>{" "}
                        ({booking.travel_month})
                      </span>
                      <span className="font-mono tabular-nums">
                        {booking.days_snapshot}D / {booking.nights_snapshot}N
                      </span>
                      <span className="font-mono tabular-nums">
                        {booking.num_travelers}{" "}
                        {booking.num_travelers === 1 ? "traveler" : "travelers"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-subtle px-3.5 py-2.5 text-xs text-ink-secondary">
                      <span className="font-medium text-ink">{booking.agency_name_snapshot}</span>
                      {booking.agency_email && (
                        <span className="break-all font-mono">{booking.agency_email}</span>
                      )}
                      {booking.agency_phone && (
                        <span className="font-mono tabular-nums">{booking.agency_phone}</span>
                      )}
                    </div>

                    {booking.special_requests && (
                      <p className="text-xs text-ink-muted">Note: {booking.special_requests}</p>
                    )}
                  </div>

                  {/* Price & Actions */}
                  <div className="flex flex-col justify-between border-t border-line pt-4 lg:w-64 lg:shrink-0 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                    <div className="space-y-1 text-xs text-ink-secondary">
                      <p className="text-ink-muted">
                        {remainingBalance > 0 && booking.status !== "CANCELLED"
                          ? "Total trip value"
                          : "Total paid"}
                      </p>
                      <p className="font-mono text-2xl font-medium tabular-nums text-ink">
                        {formatINR(booking.total_amount)}
                      </p>
                      {remainingBalance > 0 && booking.status !== "CANCELLED" ? (
                        <p className="font-mono tabular-nums">
                          <span className="text-emerald-700 dark:text-emerald-300">
                            Paid {formatINR(verifiedPaid)}
                          </span>
                          {" · "}
                          <span className="font-medium text-accent-link">
                            Due {formatINR(remainingBalance)}
                          </span>
                        </p>
                      ) : (
                        <p className="font-mono tabular-nums text-ink-muted">
                          {formatINR(booking.subtotal_amount)} + GST {formatINR(booking.tax_amount)}
                        </p>
                      )}
                      {paySummary?.latest_receipt_number && (
                        <p className="pt-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                          Receipt {paySummary.latest_receipt_number}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-col gap-2">
                      {/* Pay / Continue Balance Payment CTA */}
                      {canSubmitPayment && (
                        <button
                          type="button"
                          onClick={() => setPayModalBooking(booking)}
                          className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
                        >
                          <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>
                            {verifiedPaid > 0 || pendingAmt > 0
                              ? `Pay balance (${formatINR(submittableBalance)} left)`
                              : "Pay via Google Pay"}
                          </span>
                        </button>
                      )}

                      {!canSubmitPayment && pendingAmt > 0 && booking.status !== "CANCELLED" && (
                        <button
                          type="button"
                          onClick={() => setPayModalBooking(booking)}
                          className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-amber-700/25 bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-900 transition-colors duration-150 hover:bg-amber-100/70 dark:border-amber-400/25 dark:bg-[#2A2316] dark:text-amber-200"
                        >
                          <span>View submitted UTRs</span>
                        </button>
                      )}

                      {/* Official Printable Receipt CTA */}
                      {paySummary?.receipt_ready && (
                        <button
                          type="button"
                          onClick={() => setReceiptBookingId(booking.id)}
                          className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-700/25 bg-emerald-50/75 px-3 py-2 text-xs font-medium text-emerald-800 transition-colors duration-150 hover:bg-emerald-100/75 dark:border-emerald-400/25 dark:bg-[#192821] dark:text-emerald-300"
                        >
                          <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>View payment receipt</span>
                        </button>
                      )}

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedId(isExpanded ? null : booking.id)}
                        className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                      >
                        <span>{isExpanded ? "Hide itinerary" : "View itinerary"}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        )}
                      </button>

                      {canCancel && !isConfirmingCancel && (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(booking.id)}
                          className="inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-red-700/25 bg-red-50/75 px-3 py-2 text-xs font-medium text-red-800 transition-colors duration-150 hover:bg-red-100/80 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300 dark:hover:bg-[#382221]"
                        >
                          Cancel trip
                        </button>
                      )}

                      {booking.status === "ONGOING" && (
                        <p className="text-center text-[11px] text-ink-muted">
                          Trip in progress — cancellation closed
                        </p>
                      )}

                      {isConfirmingCancel && (
                        <div className="rounded-lg border border-red-700/25 bg-red-50/80 p-3 text-center dark:border-red-400/25 dark:bg-[#291B1A]">
                          <p className="text-xs font-medium text-red-800 dark:text-red-300">
                            Cancel this booking?
                          </p>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              disabled={cancelMutation.isPending}
                              onClick={() => cancelMutation.mutate(booking.id)}
                              className="min-h-10 flex-1 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-red-800 disabled:opacity-50"
                            >
                              {cancelMutation.isPending ? "Cancelling..." : "Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="min-h-10 flex-1 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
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
                  <div className="border-t border-line bg-subtle/50 p-5 sm:p-6">
                    {booking.inns_summary && (
                      <p className="mb-4 text-xs text-ink-secondary">
                        <span className="font-medium text-ink">Stays included:</span>{" "}
                        {booking.inns_summary}
                      </p>
                    )}
                    <div className="grid divide-y divide-line md:grid-cols-2 md:gap-x-8 md:gap-y-4 md:divide-y-0">
                      {booking.itinerary_days.map((dayItem, idx) => {
                        const dayNumber = dayItem.day || idx + 1;
                        const isToday =
                          booking.status === "ONGOING" &&
                          booking.current_trip_day === dayNumber;

                        return (
                          <div
                            key={dayNumber}
                            className={`py-3 md:border-t md:py-3 ${
                              isToday ? "md:border-accent" : "md:border-line"
                            }`}
                          >
                            <p className="flex items-center gap-2 text-xs font-medium text-ink">
                              <span className="font-mono tabular-nums text-ink-muted">
                                {String(dayNumber).padStart(2, "0")}
                              </span>
                              <span>{dayItem.title}</span>
                              {isToday && (
                                <span className="rounded px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent-link ring-1 ring-accent/30">
                                  Today
                                </span>
                              )}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                              {dayItem.places_visited.join(" · ")}
                            </p>
                            <p className="mt-1.5 text-xs text-ink-muted">
                              Stay: {dayItem.inn_name} · Meals: {dayItem.meals}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <GPayPaymentModal
        open={Boolean(payModalBooking)}
        booking={payModalBooking}
        onClose={() => setPayModalBooking(null)}
        onBookingUpdated={(updated) => setPayModalBooking(updated)}
        onViewReceipt={(id) => {
          setPayModalBooking(null);
          setReceiptBookingId(id);
        }}
      />

      <PaymentReceiptModal
        bookingId={receiptBookingId}
        onClose={() => setReceiptBookingId(null)}
      />
    </div>
  );
}
