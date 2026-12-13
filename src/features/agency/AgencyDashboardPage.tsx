// src/features/agency/AgencyDashboardPage.tsx
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Download,
  Lock,
  Mail,
  Phone,
  Play,
  Search,
  Star,
  X,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/formatters";
import { FoodBadge } from "@/components/FoodBadge";
import { AgencyPlansSection } from "@/features/agency/AgencyPlansSection";
import type { Booking, BookingStatus } from "@/types";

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
  };
  kpis: {
    active_bookings: number;
    upcoming_bookings?: number;
    ongoing_bookings?: number;
    completed_bookings?: number;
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

  useEffect(() => {
    if (!selectedBooking) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedBooking(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedBooking]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["agency-dashboard", month, statusFilter, search],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (month) params.month = month;
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get<AgencyDashboardResponse>("/agency/dashboard/", { params });
      return res.data;
    },
  });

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
    onSuccess: (updated) => {
      setStatusError("");
      setConfirmAction(null);
      setSelectedBooking(updated);
      setStatusNote(updated.trip_status_note || "");
      queryClient.invalidateQueries({ queryKey: ["agency-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
    },
    onError: (err) => {
      setStatusError(extractApiError(err, "Could not update trip status."));
    },
  });

  const bookings = useMemo(() => data?.bookings ?? [], [data?.bookings]);
  const kpis = data?.kpis;
  const agency = data?.agency;

  const filteredTravelerSum = useMemo(
    () => bookings.reduce((sum, b) => (b.status === "CANCELLED" ? sum : sum + b.num_travelers), 0),
    [bookings]
  );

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
    if (status === "CONFIRMED") return "Will Begin";
    if (status === "ONGOING") return "Ongoing";
    if (status === "COMPLETED") return "Completed";
    return "Cancelled";
  };

  const openBookingDrawer = (booking: Booking) => {
    setStatusError("");
    setConfirmAction(null);
    setStatusNote(booking.trip_status_note || "");
    setSelectedBooking(booking);
  };

  return (
    <div className="animate-editorial-enter space-y-8">
      {/* Editorial Agency Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-end">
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
            </div>
          )}
          <h1 className="mt-1 font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            {agency?.name || "Passenger Manifest"}
          </h1>
          {agency && (
            <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-ink-muted">
              <span className="break-all">{agency.contact_email}</span>
              <span>{agency.phone}</span>
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={bookings.length === 0}
          onClick={exportCsv}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-40"
        >
          <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Export manifest (CSV)</span>
        </button>
      </header>

      {/* Unified Hairline KPI Ledger */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card p-5">
          <p className="text-xs text-ink-muted">Active bookings</p>
          <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-ink">
            {kpis?.active_bookings ?? 0}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
            {kpis?.upcoming_bookings !== undefined
              ? `${kpis.upcoming_bookings} upcoming · ${kpis.ongoing_bookings ?? 0} live · ${kpis.completed_bookings ?? 0} done`
              : "Upcoming, ongoing & completed"}
          </p>
        </div>

        <div className="bg-card p-5">
          <p className="text-xs text-ink-muted">Total travelers</p>
          <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-ink">
            {kpis?.total_travelers ?? 0}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">Active passenger seats</p>
        </div>

        <div className="bg-card p-5">
          <p className="text-xs text-ink-muted">Meal split</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-medium tabular-nums text-emerald-800 dark:text-emerald-300">
              {kpis?.veg_travelers ?? 0}
              <span className="ml-1 font-sans text-xs font-normal text-ink-secondary">Veg</span>
            </span>
            <span className="text-ink-muted">/</span>
            <span className="font-mono text-2xl font-medium tabular-nums text-red-800 dark:text-red-300">
              {kpis?.non_veg_travelers ?? 0}
              <span className="ml-1 font-sans text-xs font-normal text-ink-secondary">Non-Veg</span>
            </span>
          </div>
          <p className="mt-1.5 text-xs text-ink-secondary">Catering allocation</p>
        </div>

        <div className="bg-card p-5">
          <p className="text-xs text-ink-muted">Confirmed revenue</p>
          <p className="mt-2 truncate font-mono text-3xl font-medium tabular-nums text-ink">
            {formatINR(kpis?.confirmed_revenue)}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">Inclusive of 5% GST</p>
        </div>
      </div>

      {/* Self-Service Published Plans */}
      <AgencyPlansSection />

      {/* Manifest Section + Weighted Filter Row */}
      <section className="space-y-4">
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
              className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="agency-manifest-month" className="sr-only">
              Filter by travel month
            </label>
            <select
              id="agency-manifest-month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-sm text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
            >
              {MONTHS.map((m) => (
                <option key={m || "all"} value={m}>
                  {m || "All months"}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="agency-manifest-status" className="sr-only">
              Filter by booking status
            </label>
            <select
              id="agency-manifest-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-sm text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
            >
              <option value="">All statuses</option>
              <option value="CONFIRMED">Will Begin (Confirmed)</option>
              <option value="ONGOING">Ongoing</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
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
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
            >
              Retry
            </button>
          </div>
        )}

        {/* Passenger Manifest Ledger */}
        <div className="overflow-hidden rounded-2xl border border-line bg-card">
          <div className="flex flex-col justify-between gap-1 border-b border-line px-5 py-4 sm:flex-row sm:items-baseline sm:px-6">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-xl font-normal tracking-tight text-ink">
                Booked Travelers
              </h2>
              <span className="font-mono text-xs tabular-nums text-ink-muted">
                {bookings.length} {bookings.length === 1 ? "booking" : "bookings"} ·{" "}
                {filteredTravelerSum} active seats
              </span>
            </div>
            <span className="text-xs text-ink-muted">
              Select a guest row to manage trip status &amp; contact info
            </span>
          </div>

          {isLoading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-subtle" />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-display text-xl font-normal text-ink">
                No travelers in this manifest yet
              </p>
              <p className="mt-1 text-sm text-ink-secondary">
                Booked trips for {agency?.name || "your agency"} appear here.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile & Tablet Stack */}
              <div className="divide-y divide-line lg:hidden">
                {bookings.map((b) => (
                  <div key={b.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-medium tabular-nums text-ink-muted">
                          {b.booking_ref}
                        </span>
                        <p className="mt-0.5 truncate text-sm font-medium text-ink">
                          {b.tourist_name}
                        </p>
                        <p className="truncate font-mono text-xs text-ink-muted">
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

                    <div className="grid grid-cols-2 gap-3 rounded-lg bg-subtle px-3.5 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="text-ink-muted">Package</p>
                        <p className="mt-0.5 truncate font-medium text-ink">
                          {b.package_title_snapshot}
                        </p>
                        <p className="font-mono tabular-nums text-ink-secondary">
                          {b.days_snapshot}D / {b.nights_snapshot}N
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-ink-muted">Departure</p>
                        <p className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                          {formatDate(b.start_date)}
                        </p>
                        {b.is_departure_due ? (
                          <p className="font-medium text-accent-link">Departure due</p>
                        ) : b.status === "ONGOING" && b.current_trip_day ? (
                          <p className="font-mono tabular-nums text-amber-800 dark:text-amber-300">
                            Day {b.current_trip_day} of {b.days_snapshot}
                          </p>
                        ) : (
                          <p className="text-ink-secondary">{b.travel_month}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-medium tabular-nums text-ink">
                          {b.num_travelers} {b.num_travelers === 1 ? "person" : "persons"}
                        </span>
                        <FoodBadge value={b.selected_food} />
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-medium tabular-nums text-ink">
                          {formatINR(b.total_amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => openBookingDrawer(b)}
                          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                        >
                          Manage
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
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
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {bookings.map((b) => (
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
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-medium tabular-nums text-ink">
                          {formatINR(b.total_amount)}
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
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Slide-Over Guest & Trip Lifecycle Drawer */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="agency-drawer-title"
            className="flex h-full max-h-[100dvh] w-full max-w-md flex-col overflow-y-auto border-l border-line bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div className="min-w-0">
                <p className="font-mono text-xs tabular-nums text-ink-muted">
                  {selectedBooking.booking_ref}
                </p>
                <h3
                  id="agency-drawer-title"
                  className="mt-0.5 truncate font-display text-2xl font-normal text-ink"
                >
                  {selectedBooking.tourist_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close guest details"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
              >
                <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 flex-1 space-y-5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md px-2.5 py-0.5 text-xs font-medium ${statusBadge(
                    selectedBooking.status
                  )}`}
                >
                  {statusLabel(selectedBooking.status)}
                </span>
                {selectedBooking.status === "ONGOING" && selectedBooking.current_trip_day && (
                  <span className="font-mono text-xs tabular-nums text-ink-secondary">
                    Day {selectedBooking.current_trip_day} of {selectedBooking.days_snapshot}
                  </span>
                )}
                <FoodBadge value={selectedBooking.selected_food} />
              </div>

              <div className="space-y-2 rounded-xl bg-subtle p-4">
                <p className="text-xs font-medium text-ink-muted">Guest contact</p>
                <p className="flex items-center gap-2 break-all font-mono text-xs text-ink">
                  <Mail className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} />
                  {selectedBooking.tourist_email}
                </p>
                <p className="flex items-center gap-2 font-mono text-xs tabular-nums text-ink">
                  <Phone className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} />
                  {selectedBooking.tourist_phone || "Not provided"}
                </p>
              </div>

              <div className="space-y-2 border-t border-line pt-4">
                <p className="text-xs font-medium text-ink-muted">Itinerary &amp; schedule</p>
                <p className="font-medium text-ink">{selectedBooking.package_title_snapshot}</p>
                <p className="font-mono text-xs tabular-nums text-ink-secondary">
                  {selectedBooking.days_snapshot}D / {selectedBooking.nights_snapshot}N ·{" "}
                  {formatDate(selectedBooking.start_date)}
                  {selectedBooking.end_date ? ` → ${formatDate(selectedBooking.end_date)}` : ""}
                </p>
                <p className="text-xs text-ink-secondary">
                  Group size:{" "}
                  <span className="font-mono font-medium tabular-nums text-ink">
                    {selectedBooking.num_travelers}{" "}
                    {selectedBooking.num_travelers === 1 ? "traveler" : "travelers"}
                  </span>
                </p>
                {selectedBooking.trip_started_at && (
                  <p className="font-mono text-xs tabular-nums text-ink-muted">
                    Started: {formatDateTime(selectedBooking.trip_started_at)}
                  </p>
                )}
                {selectedBooking.trip_completed_at && (
                  <p className="font-mono text-xs tabular-nums text-ink-muted">
                    Completed: {formatDateTime(selectedBooking.trip_completed_at)}
                  </p>
                )}
                {selectedBooking.special_requests && (
                  <div className="mt-2 rounded-lg border border-amber-700/20 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-400/20 dark:bg-[#2A2316] dark:text-amber-200">
                    <span className="font-medium">Special request:</span>{" "}
                    {selectedBooking.special_requests}
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-line pt-4 text-xs">
                <p className="font-medium text-ink-muted">Billing summary</p>
                <div className="flex justify-between gap-2 text-ink-secondary">
                  <span>Base rate / person</span>
                  <span className="font-mono tabular-nums text-ink">
                    {formatINR(selectedBooking.base_price_snapshot)}
                  </span>
                </div>
                {parseFloat(selectedBooking.food_surcharge_snapshot) > 0 && (
                  <div className="flex justify-between gap-2 text-ink-secondary">
                    <span>Non-veg surcharge / person</span>
                    <span className="font-mono tabular-nums text-ink">
                      {formatINR(selectedBooking.food_surcharge_snapshot)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2 text-ink-secondary">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-ink">
                    {formatINR(selectedBooking.subtotal_amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-ink-secondary">
                  <span>GST (5%)</span>
                  <span className="font-mono tabular-nums text-ink">
                    {formatINR(selectedBooking.tax_amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-t border-line pt-2.5 text-sm font-medium text-ink">
                  <span>Total collected</span>
                  <span className="font-mono tabular-nums text-accent-link">
                    {formatINR(selectedBooking.total_amount)}
                  </span>
                </div>
              </div>

              {/* Traveler-facing note input for active lifecycle transitions */}
              {(selectedBooking.status === "CONFIRMED" ||
                selectedBooking.status === "ONGOING") && (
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
                      selectedBooking.status === "CONFIRMED"
                        ? "e.g., Driver Raju assigned at Srinagar Airport Gate 2"
                        : "e.g., All guests dropped safely at airport"
                    }
                    className="w-full rounded-lg border border-line bg-input px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                </div>
              )}

              {selectedBooking.status === "COMPLETED" && selectedBooking.trip_status_note && (
                <p className="border-t border-line pt-4 text-xs text-ink-secondary">
                  <span className="font-medium text-ink">Closing note:</span>{" "}
                  {selectedBooking.trip_status_note}
                </p>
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

            {/* Lifecycle Transition Footer */}
            {selectedBooking.status === "CONFIRMED" && (
              <div className="mt-6 space-y-2.5 border-t border-line pt-4">
                <button
                  type="button"
                  disabled={statusMutation.isPending || selectedBooking.can_start_trip === false}
                  onClick={() =>
                    statusMutation.mutate({
                      bookingId: selectedBooking.id,
                      status: "ONGOING",
                      trip_status_note: statusNote,
                    })
                  }
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {selectedBooking.can_start_trip === false ? (
                    <>
                      <Lock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      <span>
                        Check-in unlocks{" "}
                        {selectedBooking.checkin_opens_on
                          ? formatDate(selectedBooking.checkin_opens_on)
                          : "24h prior"}
                      </span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      <span>
                        {statusMutation.isPending ? "Starting trip..." : "Start trip (Mark Ongoing)"}
                      </span>
                    </>
                  )}
                </button>

                {selectedBooking.can_start_trip === false && (
                  <p className="text-center text-[11px] text-ink-muted">
                    Check-in opens 24 hours before departure to protect guest cancellation rights.
                  </p>
                )}

                {confirmAction !== "CANCEL" ? (
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() => setConfirmAction("CANCEL")}
                    className="min-h-10 w-full rounded-lg border border-red-700/25 bg-red-50/75 px-4 py-2 text-xs font-medium text-red-800 transition-colors duration-150 hover:bg-red-100/80 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                  >
                    Cancel booking
                  </button>
                ) : (
                  <div className="rounded-lg border border-red-700/25 bg-red-50/80 p-3 text-center dark:border-red-400/25 dark:bg-[#291B1A]">
                    <p className="text-xs font-medium text-red-800 dark:text-red-300">
                      Cancel this booking permanently?
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            bookingId: selectedBooking.id,
                            status: "CANCELLED",
                            trip_status_note: statusNote,
                          })
                        }
                        className="min-h-9 flex-1 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                      >
                        Confirm cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="min-h-9 flex-1 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
                      >
                        Keep
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {selectedBooking.status === "ONGOING" && (
              <div className="mt-6 border-t border-line pt-4">
                {selectedBooking.is_early_completion && confirmAction !== "EARLY_COMPLETE" ? (
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() => setConfirmAction("EARLY_COMPLETE")}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    <span>Mark trip completed</span>
                  </button>
                ) : confirmAction === "EARLY_COMPLETE" ? (
                  <div className="space-y-2.5 rounded-lg border border-amber-700/25 bg-amber-50/80 p-3.5 dark:border-amber-400/25 dark:bg-[#2A2316]">
                    <p className="text-xs text-amber-900 dark:text-amber-200">
                      This itinerary is scheduled through{" "}
                      <span className="font-mono font-medium">
                        {selectedBooking.end_date ? formatDate(selectedBooking.end_date) : "its end date"}
                      </span>
                      . Mark it completed early?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            bookingId: selectedBooking.id,
                            status: "COMPLETED",
                            trip_status_note: statusNote,
                          })
                        }
                        className="min-h-9 flex-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                      >
                        {statusMutation.isPending ? "Completing..." : "Yes, mark completed"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="min-h-9 flex-1 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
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
                        bookingId: selectedBooking.id,
                        status: "COMPLETED",
                        trip_status_note: statusNote,
                      })
                    }
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    <span>
                      {statusMutation.isPending ? "Completing..." : "Mark trip completed"}
                    </span>
                  </button>
                )}
              </div>
            )}

            {(selectedBooking.status === "COMPLETED" ||
              selectedBooking.status === "CANCELLED") && (
              <div className="mt-6 border-t border-line pt-4 text-center text-xs text-ink-muted">
                {selectedBooking.status === "COMPLETED"
                  ? "This trip has concluded and is locked for audit accuracy."
                  : "This booking was cancelled and cannot be reopened."}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
