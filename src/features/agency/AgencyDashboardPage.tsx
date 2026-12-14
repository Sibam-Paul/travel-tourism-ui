// src/features/agency/AgencyDashboardPage.tsx
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Mail,
  Phone,
  Play,
  Search,
  Smartphone,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/formatters";
import { softRefresh } from "@/lib/sync";
import { FoodBadge } from "@/components/FoodBadge";
import { Portal } from "@/components/Portal";
import { AgencyPlansSection } from "@/features/agency/AgencyPlansSection";
import { AgencyPaymentsSection } from "@/features/agency/AgencyPaymentsSection";
import { AgencyPaymentProfileCard } from "@/features/agency/AgencyPaymentProfileCard";
import { PaymentReceiptModal } from "@/features/tourist/PaymentReceiptModal";
import type {
  AgencyPaymentProfile,
  Booking,
  BookingStatus,
  PaymentRecord,
} from "@/types";

const MONTHS = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface AgencyDashboardResponse {
  agency: {
    id: number;
    name: string;
    destination_name: string | null;
    rating: string;
    contact_email: string;
    phone: string;
    payment_profile?: AgencyPaymentProfile;
  };
  kpis: {
    active_bookings: number;
    upcoming_bookings?: number;
    ongoing_bookings?: number;
    completed_bookings?: number;
    pending_payment_bookings?: number;
    awaiting_verification_count?: number;
    awaiting_verification_amount?: string;
    pending_dues_amount?: string;
    total_travelers: number;
    veg_travelers: number;
    non_veg_travelers: number;
    confirmed_revenue: string;
  };
  bookings: Booking[];
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt);
}

export function AgencyDashboardPage() {
  const queryClient = useQueryClient();

  const [month, setMonth] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [confirmAction, setConfirmAction] = useState<"EARLY_COMPLETE" | "CANCEL" | null>(null);
  const [statusError, setStatusError] = useState("");
  const [receiptBookingId, setReceiptBookingId] = useState<number | null>(null);
  const [drawerRejectPaymentId, setDrawerRejectPaymentId] = useState<number | null>(null);
  const [drawerRejectReason, setDrawerRejectReason] = useState("");

  useEffect(() => {
    if (!selectedBooking || receiptBookingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedBooking(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedBooking, receiptBookingId]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["agency-dashboard", month, statusFilter, search],
    refetchOnWindowFocus: true,
    refetchInterval: 15_000,
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (month) params.month = month;
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get<AgencyDashboardResponse>("/agency/dashboard/", { params });
      return res.data;
    },
  });

  const bookings = useMemo(() => data?.bookings ?? [], [data?.bookings]);
  const kpis = data?.kpis;
  const agency = data?.agency;

  const activeDrawerBooking = useMemo(() => {
    if (!selectedBooking) return null;
    return bookings.find((b) => b.id === selectedBooking.id) ?? selectedBooking;
  }, [bookings, selectedBooking]);

  const statusMutation = useMutation({
    mutationFn: async ({
      bookingId,
      status,
      trip_status_note,
    }: {
      bookingId: number;
      status: BookingStatus;
      trip_status_note?: string;
    }) => {
      const payload: Record<string, string> = { status };
      if (trip_status_note !== undefined && trip_status_note.trim() !== "") {
        payload.trip_status_note = trip_status_note.trim();
      }
      const res = await api.patch<Booking>(`/agency/bookings/${bookingId}/status/`, payload);
      return res.data;
    },
    onSuccess: async (updated) => {
      setStatusError("");
      setConfirmAction(null);
      setSelectedBooking(updated);
      setStatusNote(updated.trip_status_note || "");
      await softRefresh(queryClient, "BOOKING_MUTATION");
    },
    onError: (err) => {
      setStatusError(extractApiError(err, "Could not update trip status."));
    },
  });

  const drawerVerifyPaymentMutation = useMutation({
    mutationFn: async (paymentId: number) => {
      const res = await api.patch<{
        detail: string;
        payment: PaymentRecord;
        booking: Booking;
      }>(`/agency/payments/${paymentId}/verify/`, {});
      return res.data;
    },
    onSuccess: async (res) => {
      setStatusError("");
      setDrawerRejectPaymentId(null);
      setDrawerRejectReason("");
      setSelectedBooking(res.booking);
      await softRefresh(queryClient, "PAYMENT_MUTATION");
    },
    onError: (err) => {
      setStatusError(extractApiError(err, "Could not verify payment installment."));
    },
  });

  const drawerRejectPaymentMutation = useMutation({
    mutationFn: async ({ paymentId, reason }: { paymentId: number; reason: string }) => {
      const res = await api.patch<{
        detail: string;
        payment: PaymentRecord;
        booking: Booking;
      }>(`/agency/payments/${paymentId}/reject/`, { reason });
      return res.data;
    },
    onSuccess: async (res) => {
      setStatusError("");
      setDrawerRejectPaymentId(null);
      setDrawerRejectReason("");
      setSelectedBooking(res.booking);
      await softRefresh(queryClient, "PAYMENT_MUTATION");
    },
    onError: (err) => {
      setStatusError(extractApiError(err, "Could not revert payment installment."));
    },
  });

  const filteredTravelerSum = useMemo(
    () =>
      bookings.reduce(
        (sum, b) =>
          b.status === "CANCELLED" || b.status === "PENDING_PAYMENT"
            ? sum
            : sum + b.num_travelers,
        0
      ),
    [bookings]
  );

  const focusPaymentProfile = () => {
    const section = document.getElementById("agency-payment-profile");
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => {
      document.getElementById("agency-inline-gpay-phone")?.focus();
    }, 350);
  };

  const exportCsv = () => {
    if (!bookings.length) return;
    const headers = [
      "Booking Ref",
      "Tourist Name",
      "Email",
      "Phone",
      "Package",
      "Duration",
      "Start Date",
      "Month",
      "Travelers",
      "Food",
      "Total INR",
      "Verified Paid INR",
      "Pending Review INR",
      "Remaining Due INR",
      "Payment State",
      "Latest Receipt",
      "Status",
      "Trip Note",
      "Special Requests",
    ];
    const rows = bookings.map((b) => [
      b.booking_ref,
      b.tourist_name,
      b.tourist_email,
      b.tourist_phone,
      b.package_title_snapshot,
      `${b.days_snapshot}D/${b.nights_snapshot}N`,
      b.start_date,
      b.travel_month,
      b.num_travelers,
      b.selected_food,
      b.total_amount,
      b.payment_summary?.verified_paid_amount ?? b.total_amount,
      b.payment_summary?.pending_verification_amount ?? "0.00",
      b.payment_summary?.remaining_balance ?? "0.00",
      b.payment_summary?.payment_state ?? "PAID",
      b.payment_summary?.latest_receipt_number ?? "",
      b.status,
      b.trip_status_note,
      b.special_requests,
    ]);

    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const slug = (agency?.name || "agency").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    link.download = `${slug}-manifest-${month || "all"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const statusBadge = (status: BookingStatus) => {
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

  const openBookingDrawer = (booking: Booking) => {
    setStatusError("");
    setConfirmAction(null);
    setDrawerRejectPaymentId(null);
    setDrawerRejectReason("");
    setStatusNote(booking.trip_status_note || "");
    setSelectedBooking(booking);
  };

  const paymentProfile = agency?.payment_profile;
  const drawerPaySummary = activeDrawerBooking?.payment_summary;
  const drawerPayments = activeDrawerBooking?.payments ?? [];

  return (
    <div className="animate-editorial-enter space-y-6 pb-24 sm:space-y-8 md:pb-8">
      {/* Editorial Agency Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:pb-6">
        <div className="min-w-0">
          {agency && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
              {agency.destination_name && (
                <span className="font-medium text-accent-link">{agency.destination_name}</span>
              )}
              {agency.rating && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-ink-secondary">
                  <Star
                    className="h-3.5 w-3.5 fill-amber-500 text-amber-600 dark:fill-amber-400 dark:text-amber-300"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  {agency.rating}
                </span>
              )}
              {paymentProfile?.upi_id && (
                <span className="break-all font-mono text-ink-secondary">
                  UPI: {paymentProfile.upi_id}
                </span>
              )}
            </div>
          )}
          <h1 className="mt-1 break-words font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            {agency?.name || "Passenger Manifest"}
          </h1>
          {agency && (
            <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-ink-muted">
              <span className="break-all">{agency.contact_email}</span>
              <span>{agency.phone}</span>
              {paymentProfile?.effective_gpay_phone && (
                <span>GPay: {paymentProfile.effective_gpay_phone}</span>
              )}
            </p>
          )}
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          <button
            type="button"
            onClick={focusPaymentProfile}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle active:scale-[0.99] sm:min-h-10 sm:px-3.5"
          >
            <Smartphone className="h-4 w-4 text-accent-link" strokeWidth={1.5} aria-hidden="true" />
            <span>Payout setup</span>
          </button>

          <button
            type="button"
            disabled={bookings.length === 0}
            onClick={exportCsv}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover active:scale-[0.99] disabled:opacity-40 sm:min-h-10 sm:px-4"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      {/* Missing UPI ID Reminder */}
      {agency && paymentProfile && !paymentProfile.upi_id && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-700/20 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center dark:border-amber-400/20 dark:bg-[#2A2316] dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>
              Add your agency <strong>UPI ID</strong> (e.g.,{" "}
              <span className="font-mono">youragency@okicici</span>) so tourists get an automatic
              scannable Google Pay QR code at checkout.
            </span>
          </div>
          <button
            type="button"
            onClick={focusPaymentProfile}
            className="min-h-9 shrink-0 rounded-lg border border-amber-800/25 bg-card px-3 py-1 font-medium text-ink hover:bg-subtle dark:border-amber-400/25"
          >
            Add UPI ID
          </button>
        </div>
      )}

      {/* 2x2 Mobile / 4-Col Desktop Hairline KPI Ledger */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
        <div className="bg-card p-4 sm:p-5">
          <p className="text-[11px] text-ink-muted sm:text-xs">Active bookings</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink sm:mt-2 sm:text-3xl">
            {kpis?.active_bookings ?? 0}
          </p>
          <p className="mt-1 truncate font-mono text-[11px] tabular-nums text-ink-secondary sm:text-xs">
            {kpis?.upcoming_bookings !== undefined
              ? `${kpis.upcoming_bookings} up · ${kpis.ongoing_bookings ?? 0} live · ${kpis.completed_bookings ?? 0} done`
              : "Confirmed & live"}
          </p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-[11px] text-ink-muted sm:text-xs">Total travelers</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink sm:mt-2 sm:text-3xl">
            {kpis?.total_travelers ?? 0}
          </p>
          <p className="mt-1 truncate text-[11px] text-ink-secondary sm:text-xs">
            {(kpis?.pending_payment_bookings ?? 0) > 0
              ? `${kpis?.pending_payment_bookings} unpaid pending`
              : "Confirmed seats"}
          </p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-[11px] text-ink-muted sm:text-xs">Meal split</p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:mt-2">
            <span className="font-mono text-xl font-medium tabular-nums text-emerald-800 sm:text-2xl dark:text-emerald-300">
              {kpis?.veg_travelers ?? 0}
              <span className="ml-0.5 font-sans text-[11px] font-normal text-ink-secondary sm:text-xs">
                Veg
              </span>
            </span>
            <span className="text-ink-muted">/</span>
            <span className="font-mono text-xl font-medium tabular-nums text-red-800 sm:text-2xl dark:text-red-300">
              {kpis?.non_veg_travelers ?? 0}
              <span className="ml-0.5 font-sans text-[11px] font-normal text-ink-secondary sm:text-xs">
                NV
              </span>
            </span>
          </div>
          <p className="mt-1 truncate text-[11px] text-ink-secondary sm:text-xs">
            Catering allocation
          </p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-[11px] text-ink-muted sm:text-xs">Collected revenue</p>
          <p className="mt-1.5 truncate font-mono text-xl font-medium tabular-nums text-ink sm:mt-2 sm:text-3xl">
            {formatINR(kpis?.confirmed_revenue)}
          </p>
          <p className="mt-1 truncate font-mono text-[11px] tabular-nums text-ink-secondary sm:text-xs">
            {Number(kpis?.pending_dues_amount ?? 0) > 0 ? (
              <span className="text-accent-link">
                {formatINR(kpis?.pending_dues_amount)} dues left
              </span>
            ) : (
              "Verified GPay cash"
            )}
          </p>
        </div>
      </div>

      {/* Incoming Auto-Verified GPay Ledger */}
      <div id="agency-payments" className="scroll-mt-20">
        <AgencyPaymentsSection
          onViewReceipt={(id) => setReceiptBookingId(id)}
          onOpenPaymentSettings={focusPaymentProfile}
        />
      </div>

      {/* Passenger Manifest Section */}
      <section id="agency-manifest" className="scroll-mt-20 space-y-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <label htmlFor="agency-manifest-search" className="sr-only">
              Search manifest bookings
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              id="agency-manifest-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guest name, email, phone, or TRP ref"
              className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-10 pr-3.5 text-base text-ink placeholder:text-ink-muted transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none sm:text-sm lg:min-h-10"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:col-span-6">
            <div>
              <label htmlFor="agency-manifest-month" className="sr-only">
                Filter by travel month
              </label>
              <select
                id="agency-manifest-month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-3 pr-8 text-base text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none sm:text-sm lg:min-h-10"
              >
                {MONTHS.map((m) => (
                  <option key={m || "all"} value={m}>
                    {m || "All months"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="agency-manifest-status" className="sr-only">
                Filter by booking status
              </label>
              <select
                id="agency-manifest-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-3 pr-8 text-base text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none sm:text-sm lg:min-h-10"
              >
                <option value="">All statuses</option>
                <option value="PENDING_PAYMENT">Pending Payment</option>
                <option value="CONFIRMED">Will Begin</option>
                <option value="ONGOING">Ongoing</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        {isError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-700/25 bg-red-50/80 p-6 text-center dark:border-red-400/25 dark:bg-[#291B1A]"
          >
            <p className="text-sm font-medium text-red-800 dark:text-red-300">
              {extractApiError(error, "Could not load agency manifest.")}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink hover:bg-accent-hover"
            >
              Retry
            </button>
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-line bg-card">
          <div className="flex flex-col justify-between gap-1 border-b border-line px-4 py-4 sm:flex-row sm:items-baseline sm:px-6">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2 className="font-display text-xl font-normal tracking-tight text-ink">
                Booked Travelers
              </h2>
              <span className="font-mono text-xs tabular-nums text-ink-muted">
                {bookings.length} {bookings.length === 1 ? "booking" : "bookings"} ·{" "}
                {filteredTravelerSum} confirmed seats
              </span>
            </div>
            <span className="text-xs text-ink-muted">
              Tap a guest to inspect payments or update trip status
            </span>
          </div>

          {isLoading ? (
            <div className="space-y-3 p-4 sm:p-5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-subtle" />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="p-8 text-center sm:p-10">
              <p className="font-display text-xl font-normal text-ink">
                No matching bookings in manifest
              </p>
              <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
                Booked trips for {agency?.name || "your agency"} sync here automatically.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile & Tablet Cards */}
              <div className="divide-y divide-line lg:hidden">
                {bookings.map((b) => {
                  const ps = b.payment_summary;
                  const paidAmt = Number(ps?.verified_paid_amount ?? b.total_amount);
                  const dueAmt = Number(ps?.remaining_balance ?? 0);

                  return (
                    <div key={b.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-medium tabular-nums text-ink-muted">
                            {b.booking_ref}
                          </span>
                          <p className="mt-0.5 truncate text-sm font-medium text-ink">
                            {b.tourist_name}
                          </p>
                          <p className="break-all font-mono text-xs text-ink-muted">
                            {b.tourist_phone || b.tourist_email}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${statusBadge(
                            b.status
                          )}`}
                        >
                          {statusLabel(b.status)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 rounded-lg bg-subtle p-3 text-xs">
                        <div className="min-w-0">
                          <p className="text-[11px] text-ink-muted">Package</p>
                          <p className="mt-0.5 truncate font-medium text-ink">
                            {b.package_title_snapshot}
                          </p>
                          <p className="font-mono text-[11px] tabular-nums text-ink-secondary">
                            {b.days_snapshot}D/{b.nights_snapshot}N · {b.num_travelers}p
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] text-ink-muted">Money breakdown</p>
                          <p className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                            {formatINR(b.total_amount)}
                          </p>
                          {b.status === "CANCELLED" ? (
                            <p className="text-[11px] text-ink-muted">Cancelled</p>
                          ) : dueAmt <= 0 ? (
                            <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                              Paid in full
                            </p>
                          ) : (
                            <p className="font-mono text-[11px] tabular-nums">
                              <span className="text-emerald-700 dark:text-emerald-300">
                                {formatINR(paidAmt)}
                              </span>
                              {" · "}
                              <span className="text-accent-link">Due {formatINR(dueAmt)}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs tabular-nums text-ink-secondary">
                            {formatDate(b.start_date)}
                          </span>
                          <FoodBadge value={b.selected_food} />
                        </div>
                        <button
                          type="button"
                          onClick={() => openBookingDrawer(b)}
                          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle active:scale-[0.98]"
                        >
                          Manage
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Operational Table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-subtle/60 text-xs font-medium text-ink-secondary">
                    <tr>
                      <th className="px-5 py-3">Ref</th>
                      <th className="px-4 py-3">Tourist</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Departure</th>
                      <th className="px-4 py-3">Group</th>
                      <th className="px-4 py-3">Meal</th>
                      <th className="px-4 py-3 text-right">Money breakdown</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {bookings.map((b) => {
                      const ps = b.payment_summary;
                      const paidAmt = Number(ps?.verified_paid_amount ?? b.total_amount);
                      const dueAmt = Number(ps?.remaining_balance ?? 0);

                      return (
                        <tr
                          key={b.id}
                          onClick={() => openBookingDrawer(b)}
                          className="cursor-pointer transition-colors duration-150 hover:bg-subtle/60"
                        >
                          <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs tabular-nums text-ink-muted">
                            {b.booking_ref}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-ink">{b.tourist_name}</p>
                            <p className="font-mono text-xs text-ink-muted">
                              {b.tourist_phone || b.tourist_email}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-ink">{b.package_title_snapshot}</p>
                            <p className="font-mono text-xs tabular-nums text-ink-muted">
                              {b.days_snapshot}D / {b.nights_snapshot}N
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <p className="font-mono tabular-nums text-ink">
                              {formatDate(b.start_date)}
                            </p>
                            {b.is_departure_due ? (
                              <p className="text-xs font-medium text-accent-link">Departure due</p>
                            ) : b.status === "ONGOING" && b.current_trip_day ? (
                              <p className="font-mono text-xs tabular-nums text-amber-800 dark:text-amber-300">
                                Day {b.current_trip_day} of {b.days_snapshot}
                              </p>
                            ) : (
                              <p className="text-xs text-ink-muted">{b.travel_month}</p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono tabular-nums text-ink">
                            {b.num_travelers}p
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <FoodBadge value={b.selected_food} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <p className="font-mono font-medium tabular-nums text-ink">
                              {formatINR(b.total_amount)}
                            </p>
                            {b.status === "CANCELLED" ? (
                              <p className="font-mono text-[11px] text-ink-muted">Cancelled</p>
                            ) : dueAmt <= 0 ? (
                              <p className="font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-300">
                                Paid
                                {(ps?.verified_installments ?? 0) > 1
                                  ? ` · ${ps?.verified_installments} splits`
                                  : ""}
                              </p>
                            ) : (
                              <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                                <span className="text-emerald-700 dark:text-emerald-300">
                                  Paid {formatINR(paidAmt)}
                                </span>
                                {" · "}
                                <span className="text-accent-link">Due {formatINR(dueAmt)}</span>
                              </p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span
                              className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusBadge(
                                b.status
                              )}`}
                            >
                              {statusLabel(b.status)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openBookingDrawer(b);
                              }}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg px-2.5 text-xs font-medium text-accent-link transition-colors duration-150 hover:bg-subtle"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Inline Self-Service Payout & UPI Setup Card */}
      <AgencyPaymentProfileCard sectionId="agency-payment-profile" />

      {/* Self-Service Published Plans */}
      <AgencyPlansSection />

      {/* Portaled Bottom-Sheet (Mobile) / Right Drawer (Desktop) */}
      {activeDrawerBooking && (
        <Portal>
          <div
            className="animate-sheet-fade fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] md:items-stretch md:justify-end"
            onClick={() => setSelectedBooking(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="agency-drawer-title"
              className="animate-sheet-up flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-line bg-card shadow-2xl md:h-full md:max-h-[100dvh] md:max-w-md md:rounded-none md:border-l md:border-t-0"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Mobile Grab Pill */}
              <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-control md:hidden" />

              {/* Sticky Drawer Header */}
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <p className="font-mono text-xs tabular-nums text-ink-muted">
                    {activeDrawerBooking.booking_ref}
                  </p>
                  <h3
                    id="agency-drawer-title"
                    className="mt-0.5 truncate font-display text-2xl font-normal text-ink"
                  >
                    {activeDrawerBooking.tourist_name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBooking(null)}
                  aria-label="Close guest details"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-subtle hover:text-ink"
                >
                  <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 text-sm sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md px-2.5 py-0.5 text-xs font-medium ${statusBadge(
                      activeDrawerBooking.status
                    )}`}
                  >
                    {statusLabel(activeDrawerBooking.status)}
                  </span>
                  {activeDrawerBooking.status === "ONGOING" &&
                    activeDrawerBooking.current_trip_day && (
                      <span className="font-mono text-xs tabular-nums text-ink-secondary">
                        Day {activeDrawerBooking.current_trip_day} of{" "}
                        {activeDrawerBooking.days_snapshot}
                      </span>
                    )}
                  <FoodBadge value={activeDrawerBooking.selected_food} />
                </div>

                <div className="space-y-2 rounded-xl bg-subtle p-4">
                  <p className="text-xs font-medium text-ink-muted">Guest contact</p>
                  <p className="flex items-center gap-2 break-all font-mono text-xs text-ink">
                    <Mail className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} />
                    {activeDrawerBooking.tourist_email}
                  </p>
                  <p className="flex items-center gap-2 font-mono text-xs tabular-nums text-ink">
                    <Phone className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} />
                    {activeDrawerBooking.tourist_phone || "Not provided"}
                  </p>
                </div>

                {/* Split Payment Ledger */}
                {drawerPaySummary && (
                  <div className="space-y-3 border-t border-line pt-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-ink-muted">Payment &amp; split tracker</p>
                      {drawerPaySummary.receipt_ready && (
                        <button
                          type="button"
                          onClick={() => setReceiptBookingId(activeDrawerBooking.id)}
                          className="inline-flex items-center gap-1 font-medium text-accent-link hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Receipt</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-subtle p-3">
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">Verified</p>
                        <p className="mt-0.5 truncate font-mono font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
                          {formatINR(drawerPaySummary.verified_paid_amount)}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">In review</p>
                        <p className="mt-0.5 truncate font-mono font-medium tabular-nums text-amber-800 dark:text-amber-300">
                          {formatINR(drawerPaySummary.pending_verification_amount)}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">Due</p>
                        <p className="mt-0.5 truncate font-mono font-medium tabular-nums text-ink">
                          {formatINR(drawerPaySummary.remaining_balance)}
                        </p>
                      </div>
                    </div>

                    {drawerPayments.length > 0 && (
                      <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                        {drawerPayments.map((p) => (
                          <div key={p.id} className="space-y-2 bg-card p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-medium tabular-nums text-ink">
                                #{p.installment_number} · {formatINR(p.amount_inr)}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  p.status === "VERIFIED"
                                    ? "bg-emerald-50 text-emerald-800 dark:bg-[#192821] dark:text-emerald-300"
                                    : p.status === "REJECTED"
                                      ? "bg-red-50 text-red-800 dark:bg-[#291B1A] dark:text-red-300"
                                      : "bg-amber-50 text-amber-900 dark:bg-[#2A2316] dark:text-amber-200"
                                }`}
                              >
                                {p.status === "SUBMITTED"
                                  ? "Pending"
                                  : p.status === "VERIFIED"
                                    ? p.receipt_number || "Verified"
                                    : "Reverted"}
                              </span>
                            </div>
                            <p className="break-all font-mono text-[11px] tabular-nums text-ink-muted">
                              UTR {p.utr_number} · {p.sender_phone} → {p.receiver_phone}
                            </p>
                            {p.status === "REJECTED" && p.rejection_reason && (
                              <p className="text-[11px] text-red-700 dark:text-red-300">
                                Reason: {p.rejection_reason}
                              </p>
                            )}

                            {p.status === "SUBMITTED" && drawerRejectPaymentId !== p.id && (
                              <div className="flex gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={drawerVerifyPaymentMutation.isPending}
                                  onClick={() => drawerVerifyPaymentMutation.mutate(p.id)}
                                  className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-md bg-accent px-2.5 text-[11px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  <span>Verify</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDrawerRejectPaymentId(p.id);
                                    setDrawerRejectReason("");
                                  }}
                                  className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-md border border-red-700/25 bg-red-50/75 px-2.5 text-[11px] font-medium text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                                >
                                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  <span>Revert</span>
                                </button>
                              </div>
                            )}

                            {p.status === "VERIFIED" &&
                              activeDrawerBooking.status !== "COMPLETED" &&
                              drawerRejectPaymentId !== p.id && (
                                <div className="flex justify-end pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDrawerRejectPaymentId(p.id);
                                      setDrawerRejectReason("");
                                    }}
                                    className="text-[11px] font-medium text-ink-muted hover:text-red-700 dark:hover:text-red-300"
                                  >
                                    Revert mismatch
                                  </button>
                                </div>
                              )}

                            {drawerRejectPaymentId === p.id && (
                              <div className="space-y-2 pt-1">
                                <input
                                  type="text"
                                  value={drawerRejectReason}
                                  onChange={(e) => setDrawerRejectReason(e.target.value)}
                                  placeholder="Reason (e.g., not received in GPay)"
                                  className="min-h-9 w-full rounded-md border border-control bg-input px-2.5 text-xs text-ink focus:border-accent focus:outline-none"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={
                                      drawerRejectPaymentMutation.isPending ||
                                      !drawerRejectReason.trim()
                                    }
                                    onClick={() =>
                                      drawerRejectPaymentMutation.mutate({
                                        paymentId: p.id,
                                        reason: drawerRejectReason.trim(),
                                      })
                                    }
                                    className="min-h-9 flex-1 rounded-md bg-red-700 px-2.5 text-[11px] font-medium text-white hover:bg-red-800 disabled:opacity-50"
                                  >
                                    Confirm revert
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDrawerRejectPaymentId(null)}
                                    className="min-h-9 rounded-md border border-control bg-card px-2.5 text-[11px] font-medium text-ink"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2 border-t border-line pt-4">
                  <p className="text-xs font-medium text-ink-muted">Itinerary &amp; schedule</p>
                  <p className="break-words font-medium text-ink">
                    {activeDrawerBooking.package_title_snapshot}
                  </p>
                  <p className="font-mono text-xs tabular-nums text-ink-secondary">
                    {activeDrawerBooking.days_snapshot}D / {activeDrawerBooking.nights_snapshot}N ·{" "}
                    {formatDate(activeDrawerBooking.start_date)}
                    {activeDrawerBooking.end_date
                      ? ` → ${formatDate(activeDrawerBooking.end_date)}`
                      : ""}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Group size:{" "}
                    <span className="font-mono font-medium tabular-nums text-ink">
                      {activeDrawerBooking.num_travelers}{" "}
                      {activeDrawerBooking.num_travelers === 1 ? "traveler" : "travelers"}
                    </span>
                  </p>
                  {activeDrawerBooking.trip_started_at && (
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      Started: {formatDateTime(activeDrawerBooking.trip_started_at)}
                    </p>
                  )}
                  {activeDrawerBooking.trip_completed_at && (
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      Completed: {formatDateTime(activeDrawerBooking.trip_completed_at)}
                    </p>
                  )}
                  {activeDrawerBooking.special_requests && (
                    <div className="mt-2 rounded-lg border border-amber-700/20 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-400/20 dark:bg-[#2A2316] dark:text-amber-200">
                      <span className="font-medium">Special request:</span>{" "}
                      {activeDrawerBooking.special_requests}
                    </div>
                  )}
                </div>

                <div className="space-y-2 border-t border-line pt-4 text-xs">
                  <p className="font-medium text-ink-muted">Billing summary</p>
                  <div className="flex justify-between gap-2 text-ink-secondary">
                    <span>Base rate / person</span>
                    <span className="font-mono tabular-nums text-ink">
                      {formatINR(activeDrawerBooking.base_price_snapshot)}
                    </span>
                  </div>
                  {parseFloat(activeDrawerBooking.food_surcharge_snapshot) > 0 && (
                    <div className="flex justify-between gap-2 text-ink-secondary">
                      <span>Non-veg surcharge / person</span>
                      <span className="font-mono tabular-nums text-ink">
                        {formatINR(activeDrawerBooking.food_surcharge_snapshot)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 text-ink-secondary">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums text-ink">
                      {formatINR(activeDrawerBooking.subtotal_amount)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 text-ink-secondary">
                    <span>GST (5%)</span>
                    <span className="font-mono tabular-nums text-ink">
                      {formatINR(activeDrawerBooking.tax_amount)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-line pt-2.5 text-sm font-medium text-ink">
                    <span>Total booking value</span>
                    <span className="font-mono tabular-nums text-accent-link">
                      {formatINR(activeDrawerBooking.total_amount)}
                    </span>
                  </div>
                </div>

                {(activeDrawerBooking.status === "CONFIRMED" ||
                  activeDrawerBooking.status === "ONGOING") && (
                  <div className="space-y-1.5 border-t border-line pt-4">
                    <label
                      htmlFor="agency-trip-note"
                      className="block text-xs font-medium text-ink-muted"
                    >
                      Traveler status note (optional)
                    </label>
                    <textarea
                      id="agency-trip-note"
                      rows={2}
                      maxLength={280}
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder={
                        activeDrawerBooking.status === "CONFIRMED"
                          ? "e.g., Driver Raju assigned at airport"
                          : "e.g., All guests dropped safely"
                      }
                      className="w-full rounded-lg border border-line bg-input px-3 py-2 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:text-xs"
                    />
                  </div>
                )}

                {statusError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-700/25 bg-red-50/80 p-3 text-xs text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                  >
                    {statusError}
                  </div>
                )}
              </div>

              {/* Sticky Drawer Footer */}
              <div className="shrink-0 border-t border-line bg-card px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 md:pb-5">
                {activeDrawerBooking.status === "PENDING_PAYMENT" && (
                  <div className="space-y-2.5">
                    <p className="text-center text-xs text-ink-secondary">
                      Awaiting the guest&apos;s first Google Pay deposit. Seats confirm
                      automatically on payment.
                    </p>
                    {confirmAction !== "CANCEL" ? (
                      <button
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={() => setConfirmAction("CANCEL")}
                        className="min-h-10 w-full rounded-lg border border-red-700/25 bg-red-50/75 px-4 py-2 text-xs font-medium text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                      >
                        Cancel unpaid booking
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              bookingId: activeDrawerBooking.id,
                              status: "CANCELLED",
                            })
                          }
                          className="min-h-10 flex-1 rounded-lg bg-red-700 px-3 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                        >
                          Confirm cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="min-h-10 flex-1 rounded-lg border border-control bg-card px-3 text-xs font-medium text-ink"
                        >
                          Keep
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {activeDrawerBooking.status === "CONFIRMED" && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={
                        statusMutation.isPending || activeDrawerBooking.can_start_trip === false
                      }
                      onClick={() =>
                        statusMutation.mutate({
                          bookingId: activeDrawerBooking.id,
                          status: "ONGOING",
                          trip_status_note: statusNote,
                        })
                      }
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {activeDrawerBooking.can_start_trip === false ? (
                        <>
                          <Lock className="h-4 w-4" strokeWidth={1.5} />
                          <span>
                            Unlocks{" "}
                            {activeDrawerBooking.checkin_opens_on
                              ? formatDate(activeDrawerBooking.checkin_opens_on)
                              : "24h prior"}
                          </span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" strokeWidth={1.5} />
                          <span>
                            {statusMutation.isPending
                              ? "Starting trip..."
                              : "Start trip (Mark Ongoing)"}
                          </span>
                        </>
                      )}
                    </button>

                    {confirmAction !== "CANCEL" ? (
                      <button
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={() => setConfirmAction("CANCEL")}
                        className="min-h-10 w-full rounded-lg border border-red-700/25 bg-red-50/75 px-4 py-2 text-xs font-medium text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                      >
                        Cancel booking
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              bookingId: activeDrawerBooking.id,
                              status: "CANCELLED",
                              trip_status_note: statusNote,
                            })
                          }
                          className="min-h-10 flex-1 rounded-lg bg-red-700 px-3 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                        >
                          Confirm cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="min-h-10 flex-1 rounded-lg border border-control bg-card px-3 text-xs font-medium text-ink"
                        >
                          Keep
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {activeDrawerBooking.status === "ONGOING" && (
                  <div className="space-y-2">
                    {Number(drawerPaySummary?.remaining_balance ?? 0) > 0 ? (
                      <>
                        <button
                          type="button"
                          disabled
                          className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink opacity-45"
                        >
                          <Lock className="h-4 w-4" strokeWidth={1.5} />
                          <span>
                            {formatINR(drawerPaySummary?.remaining_balance)} due before completing
                          </span>
                        </button>
                        <p className="text-center text-[11px] text-ink-muted">
                          Remaining GPay balance must hit ₹0 before closing this trip.
                        </p>
                      </>
                    ) : activeDrawerBooking.is_early_completion &&
                      confirmAction !== "EARLY_COMPLETE" ? (
                      <button
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={() => setConfirmAction("EARLY_COMPLETE")}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                        <span>Mark trip completed</span>
                      </button>
                    ) : confirmAction === "EARLY_COMPLETE" ? (
                      <div className="space-y-2">
                        <p className="text-center text-xs text-amber-900 dark:text-amber-200">
                          Scheduled through{" "}
                          <span className="font-mono font-medium">
                            {activeDrawerBooking.end_date
                              ? formatDate(activeDrawerBooking.end_date)
                              : "end date"}
                          </span>
                          . Complete early?
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({
                                bookingId: activeDrawerBooking.id,
                                status: "COMPLETED",
                                trip_status_note: statusNote,
                              })
                            }
                            className="min-h-10 flex-1 rounded-lg bg-accent px-3 text-xs font-medium text-accent-ink"
                          >
                            Yes, complete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction(null)}
                            className="min-h-10 flex-1 rounded-lg border border-control bg-card px-3 text-xs font-medium text-ink"
                          >
                            Back
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            bookingId: activeDrawerBooking.id,
                            status: "COMPLETED",
                            trip_status_note: statusNote,
                          })
                        }
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                        <span>
                          {statusMutation.isPending ? "Completing..." : "Mark trip completed"}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {(activeDrawerBooking.status === "COMPLETED" ||
                  activeDrawerBooking.status === "CANCELLED") && (
                  <p className="text-center text-xs text-ink-muted">
                    {activeDrawerBooking.status === "COMPLETED"
                      ? "Trip concluded and locked for audit accuracy."
                      : "This booking was cancelled and cannot be reopened."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </Portal>
      )}

      <PaymentReceiptModal
        bookingId={receiptBookingId}
        onClose={() => setReceiptBookingId(null)}
      />
    </div>
  );
}
