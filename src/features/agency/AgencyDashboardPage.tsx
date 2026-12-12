import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  CheckCircle2,
  Download,
  IndianRupee,
  Mail,
  MapPin,
  Phone,
  Search,
  Star,
  Users,
  Utensils,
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

export function AgencyDashboardPage() {
  const queryClient = useQueryClient();

  const [month, setMonth] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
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
    mutationFn: async ({ bookingId, status }: { bookingId: number; status: BookingStatus }) => {
      const res = await api.patch<Booking>(`/agency/bookings/${bookingId}/status/`, { status });
      return res.data;
    },
    onSuccess: (updated) => {
      setStatusError("");
      setSelectedBooking(updated);
      queryClient.invalidateQueries({ queryKey: ["agency-dashboard"] });
    },
    onError: (err) => {
      setStatusError(extractApiError(err, "Could not update booking status."));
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
      return "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300";
    }
    if (status === "COMPLETED") {
      return "border border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-700/60 dark:bg-[#172530] dark:text-sky-300";
    }
    return "border border-line bg-subtle text-ink-secondary";
  };

  const openBookingDrawer = (booking: Booking) => {
    setStatusError("");
    setSelectedBooking(booking);
  };

  return (
    <div className="space-y-6">
      {/* Agency Header */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-card p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {agency?.destination_name && (
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                <MapPin className="h-3 w-3 shrink-0 text-accent-link" aria-hidden="true" />
                {agency.destination_name}
              </span>
            )}
            {agency?.rating && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-amber-900 dark:border-amber-700/60 dark:bg-[#2A2316] dark:text-amber-300">
                <Star
                  className="h-3 w-3 fill-amber-500 text-amber-600 dark:text-amber-300"
                  aria-hidden="true"
                />
                {agency.rating}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {agency?.name || "Passenger Manifest"}
          </h1>
          {agency && (
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
              <span className="inline-flex min-w-0 items-center gap-1 break-all">
                <Mail className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                <span className="font-mono">{agency.contact_email}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Phone className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                {agency.phone}
              </span>
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={bookings.length === 0}
          onClick={exportCsv}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink disabled:opacity-40"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Export Manifest (CSV)</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Active Bookings</span>
            <Calendar className="h-4 w-4 text-accent-link" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
            {kpis?.active_bookings ?? 0}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">Confirmed &amp; completed trips</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Total Travelers</span>
            <Users className="h-4 w-4 text-sky-700 dark:text-sky-300" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
            {kpis?.total_travelers ?? 0}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">Active passenger headcount</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Meal Prep Split</span>
            <Utensils
              className="h-4 w-4 text-emerald-700 dark:text-emerald-300"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
              {kpis?.veg_travelers ?? 0}{" "}
              <span className="font-sans text-xs font-medium text-ink-secondary">Veg</span>
            </span>
            <span className="text-ink-muted">/</span>
            <span className="font-mono text-2xl font-semibold tabular-nums text-red-800 dark:text-red-300">
              {kpis?.non_veg_travelers ?? 0}{" "}
              <span className="font-sans text-xs font-medium text-ink-secondary">Non-Veg</span>
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-secondary">Active catering breakdown</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Confirmed Revenue</span>
            <IndianRupee
              className="h-4 w-4 text-amber-700 dark:text-amber-300"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 truncate font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
            {formatINR(kpis?.confirmed_revenue)}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">Inclusive of 5% GST</p>
        </div>
      </div>

      {/* Agency Published Plans */}
      <AgencyPlansSection />

      {/* Filters Bar */}
      <div className="grid gap-3 rounded-xl border border-line bg-card p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <label htmlFor="agency-manifest-search" className="sr-only">
            Search manifest bookings
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="agency-manifest-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tourist name, email, phone, or TRP ref..."
            className="min-h-10 w-full rounded-lg border border-control bg-input py-2 pl-10 pr-3 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="agency-manifest-month" className="sr-only">
            Filter by travel month
          </label>
          <select
            id="agency-manifest-month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
          >
            {MONTHS.map((m) => (
              <option key={m || "all"} value={m}>
                {m ? `Month: ${m}` : "All Travel Months"}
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
            className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Error State */}
      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-700/60 dark:bg-[#2B1A19]"
        >
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {extractApiError(error, "Could not load agency manifest.")}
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

      {/* Passenger Manifest */}
      <div className="overflow-hidden rounded-xl border border-line bg-card">
        <div className="flex flex-col justify-between gap-1 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
          <h2 className="text-sm font-semibold text-ink">
            Booked Travelers (
            <span className="font-mono tabular-nums">
              {bookings.length} {bookings.length === 1 ? "booking" : "bookings"} ·{" "}
              {filteredTravelerSum} active seats
            </span>
            )
          </h2>
          <span className="text-xs text-ink-muted">
            Select a booking for guest contact and status updates
          </span>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-subtle" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-8 text-center sm:p-12">
            <p className="text-base font-semibold text-ink">No travelers in this manifest yet</p>
            <p className="mt-1 text-sm text-ink-secondary">
              Bookings for {agency?.name || "your agency"} appear here once confirmed.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Card Stack */}
            <div className="divide-y divide-line lg:hidden">
              {bookings.map((b) => (
                <div key={b.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-semibold tabular-nums text-ink-secondary">
                        {b.booking_ref}
                      </span>
                      <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                        {b.tourist_name}
                      </p>
                      <p className="truncate font-mono text-xs text-ink-muted">
                        {b.tourist_phone || b.tourist_email}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge(
                        b.status
                      )}`}
                    >
                      {b.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-subtle p-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-ink-muted">Package</p>
                      <p className="mt-0.5 truncate font-semibold text-ink">
                        {b.package_title_snapshot}
                      </p>
                      <p className="font-mono tabular-nums text-ink-secondary">
                        {b.days_snapshot}D / {b.nights_snapshot}N
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-ink-muted">Departure</p>
                      <p className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                        {formatDate(b.start_date)}
                      </p>
                      <p className="text-ink-secondary">{b.travel_month}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                        {b.num_travelers} {b.num_travelers === 1 ? "Person" : "Persons"}
                      </span>
                      <FoodBadge value={b.selected_food} />
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                        {formatINR(b.total_amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openBookingDrawer(b)}
                        className="inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-3 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Operational Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-subtle text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Booking Ref</th>
                    <th className="px-4 py-3">Tourist</th>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">Departure</th>
                    <th className="px-4 py-3">Group</th>
                    <th className="px-4 py-3">Meal</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {bookings.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => openBookingDrawer(b)}
                      className="cursor-pointer transition-colors duration-150 hover:bg-subtle"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold tabular-nums text-ink-secondary">
                        {b.booking_ref}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-ink">{b.tourist_name}</p>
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
                        <p className="font-mono font-medium tabular-nums text-ink">
                          {formatDate(b.start_date)}
                        </p>
                        <p className="text-xs text-ink-muted">{b.travel_month}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-semibold tabular-nums text-ink">
                        {b.num_travelers} {b.num_travelers === 1 ? "Person" : "Persons"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <FoodBadge value={b.selected_food} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-ink">
                        {formatINR(b.total_amount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge(
                            b.status
                          )}`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openBookingDrawer(b);
                          }}
                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-control bg-card px-3 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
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

      {/* Slide-Over Guest Detail Drawer */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="agency-drawer-title"
            className="flex h-full max-h-[100dvh] w-full max-w-md flex-col overflow-y-auto border-l border-line bg-card p-5 shadow-lg sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold tabular-nums text-ink-muted">
                  {selectedBooking.booking_ref}
                </p>
                <h3
                  id="agency-drawer-title"
                  className="mt-0.5 truncate text-xl font-semibold text-ink"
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
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 flex-1 space-y-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadge(
                    selectedBooking.status
                  )}`}
                >
                  {selectedBooking.status}
                </span>
                <FoodBadge value={selectedBooking.selected_food} />
              </div>

              <div className="space-y-2 rounded-xl border border-line bg-subtle p-4">
                <p className="text-xs font-semibold text-ink-muted">Guest Contact</p>
                <p className="flex items-center gap-2 break-all font-mono text-xs text-ink">
                  <Mail className="h-4 w-4 shrink-0 text-accent-link" aria-hidden="true" />
                  {selectedBooking.tourist_email}
                </p>
                <p className="flex items-center gap-2 font-mono text-xs tabular-nums text-ink">
                  <Phone className="h-4 w-4 shrink-0 text-accent-link" aria-hidden="true" />
                  {selectedBooking.tourist_phone || "Not provided"}
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-line bg-card p-4">
                <p className="text-xs font-semibold text-ink-muted">Trip Details</p>
                <p className="font-semibold text-ink">{selectedBooking.package_title_snapshot}</p>
                <p className="font-mono text-xs tabular-nums text-ink-secondary">
                  {selectedBooking.days_snapshot} Days / {selectedBooking.nights_snapshot} Nights ·
                  Departure: {formatDate(selectedBooking.start_date)} ({selectedBooking.travel_month}
                  )
                </p>
                <p className="text-xs text-ink-secondary">
                  Group size:{" "}
                  <strong className="font-mono font-semibold tabular-nums text-ink">
                    {selectedBooking.num_travelers}{" "}
                    {selectedBooking.num_travelers === 1 ? "traveler" : "travelers"}
                  </strong>
                </p>
                {selectedBooking.special_requests && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-[#2A2316] dark:text-amber-200">
                    <strong>Special Request:</strong> {selectedBooking.special_requests}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 rounded-xl border border-line bg-card p-4 text-xs">
                <p className="mb-2 font-semibold text-ink-muted">Billing Snapshot</p>
                <div className="flex justify-between gap-2 text-ink-secondary">
                  <span>Base Rate / Person</span>
                  <span className="font-mono tabular-nums text-ink">
                    {formatINR(selectedBooking.base_price_snapshot)}
                  </span>
                </div>
                {parseFloat(selectedBooking.food_surcharge_snapshot) > 0 && (
                  <div className="flex justify-between gap-2 text-ink-secondary">
                    <span>Non-Veg Surcharge / Person</span>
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
                <div className="flex justify-between gap-2 border-t border-line pt-2 text-sm font-semibold text-ink">
                  <span>Total Collected</span>
                  <span className="font-mono tabular-nums text-accent-link">
                    {formatINR(selectedBooking.total_amount)}
                  </span>
                </div>
              </div>

              {statusError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
                >
                  {statusError}
                </div>
              )}
            </div>

            {selectedBooking.status !== "CANCELLED" && (
              <div className="mt-6 border-t border-line pt-4">
                {selectedBooking.status === "CONFIRMED" ? (
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({
                        bookingId: selectedBooking.id,
                        status: "COMPLETED",
                      })
                    }
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-canvas transition-colors duration-150 hover:bg-emerald-700 hover:text-white disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {statusMutation.isPending ? "Updating..." : "Mark Trip as Completed"}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({
                        bookingId: selectedBooking.id,
                        status: "CONFIRMED",
                      })
                    }
                    className="min-h-11 w-full rounded-lg border border-control bg-card px-4 py-2.5 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-60"
                  >
                    Reopen as Confirmed
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}