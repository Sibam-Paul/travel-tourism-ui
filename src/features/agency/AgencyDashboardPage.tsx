import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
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
    destination_name: string;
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

  const bookings = data?.bookings ?? [];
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
    if (status === "CONFIRMED") return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    if (status === "COMPLETED") return "bg-sky-50 text-sky-700 ring-1 ring-sky-200";
    return "bg-stone-100 text-slate-500 ring-1 ring-stone-200";
  };

  return (
    <div className="space-y-6">
      {/* Agency Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#D95D39]">
            <span className="inline-flex items-center gap-1 uppercase tracking-wider">
              <Building2 className="h-3.5 w-3.5" />
              Agency Operations Desk
            </span>
            {agency?.destination_name && (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-slate-700">
                <MapPin className="h-3 w-3 text-[#D95D39]" />
                {agency.destination_name}
              </span>
            )}
            {agency?.rating && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800">
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                {agency.rating}
              </span>
            )}
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {agency?.name || "Passenger Manifest"}
          </h1>
          {agency && (
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />
                {agency.contact_email}
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" />
                {agency.phone}
              </span>
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={bookings.length === 0}
          onClick={exportCsv}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#D95D39] disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          Export Manifest (CSV)
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Bookings
            <Calendar className="h-4 w-4 text-[#D95D39]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">{kpis?.active_bookings ?? 0}</p>
          <p className="mt-1 text-xs text-slate-500">Confirmed &amp; completed trips</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Travelers
            <Users className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">{kpis?.total_travelers ?? 0}</p>
          <p className="mt-1 text-xs text-slate-500">Total active passenger seats</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            Meal Prep Split
            <Utensils className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-2xl font-bold text-emerald-700">
              {kpis?.veg_travelers ?? 0}{" "}
              <span className="text-xs font-medium text-slate-500">Veg</span>
            </span>
            <span className="text-stone-300">/</span>
            <span className="text-2xl font-bold text-red-700">
              {kpis?.non_veg_travelers ?? 0}{" "}
              <span className="text-xs font-medium text-slate-500">Non-Veg</span>
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Active passenger catering count</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            Confirmed Revenue
            <IndianRupee className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            {formatINR(kpis?.confirmed_revenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Inclusive of 5% GST</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tourist name, email, phone, or TRP ref..."
            className="w-full rounded-xl border border-stone-300 bg-white py-2 pl-10 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            {MONTHS.map((m) => (
              <option key={m || "all"} value={m}>
                {m ? `Month: ${m}` : "All Travel Months"}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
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
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm text-red-700">
            {extractApiError(error, "Could not load agency manifest.")}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* Passenger Manifest Table */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">
            Booked Travelers ({bookings.length} {bookings.length === 1 ? "booking" : "bookings"} •{" "}
            {filteredTravelerSum} active seats)
          </h2>
          <span className="text-xs text-slate-500">Click any row for guest contact &amp; status</span>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-stone-100" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-slate-900">No travelers in this manifest yet</p>
            <p className="mt-1 text-sm text-slate-500">
              When a tourist books a trip with {agency?.name || "your agency"}, their details appear
              here immediately.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-[#FAF9F6] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Booking Ref</th>
                  <th className="px-5 py-3">Tourist</th>
                  <th className="px-5 py-3">Package</th>
                  <th className="px-5 py-3">Departure</th>
                  <th className="px-5 py-3">Group</th>
                  <th className="px-5 py-3">Meal</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {bookings.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => {
                      setStatusError("");
                      setSelectedBooking(b);
                    }}
                    className="cursor-pointer transition hover:bg-stone-50"
                  >
                    <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-bold text-slate-700">
                      {b.booking_ref}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{b.tourist_name}</p>
                      <p className="text-xs text-slate-500">{b.tourist_phone || b.tourist_email}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">{b.package_title_snapshot}</p>
                      <p className="text-xs text-slate-500">
                        {b.days_snapshot}D / {b.nights_snapshot}N
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <p className="font-medium text-slate-900">{formatDate(b.start_date)}</p>
                      <p className="text-xs text-slate-500">{b.travel_month}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                      {b.num_travelers} {b.num_travelers === 1 ? "Person" : "Persons"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <FoodBadge value={b.selected_food} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-slate-900">
                      {formatINR(b.total_amount)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadge(
                          b.status
                        )}`}
                      >
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Slide-Over Guest Detail Drawer */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-stone-200 pb-4">
              <div>
                <p className="font-mono text-xs font-bold text-slate-500">
                  {selectedBooking.booking_ref}
                </p>
                <h3 className="mt-0.5 text-xl font-bold text-slate-900">
                  {selectedBooking.tourist_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 flex-1 space-y-5 text-sm">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadge(
                    selectedBooking.status
                  )}`}
                >
                  {selectedBooking.status}
                </span>
                <FoodBadge value={selectedBooking.selected_food} />
              </div>

              <div className="space-y-2 rounded-2xl bg-[#FAF9F6] p-4 ring-1 ring-stone-200">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Guest Contact
                </p>
                <p className="flex items-center gap-2 text-slate-800">
                  <Mail className="h-4 w-4 text-[#D95D39]" />
                  {selectedBooking.tourist_email}
                </p>
                <p className="flex items-center gap-2 text-slate-800">
                  <Phone className="h-4 w-4 text-[#D95D39]" />
                  {selectedBooking.tourist_phone || "Not provided"}
                </p>
              </div>

              <div className="space-y-2 rounded-2xl border border-stone-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Trip Details
                </p>
                <p className="font-bold text-slate-900">{selectedBooking.package_title_snapshot}</p>
                <p className="text-xs text-slate-600">
                  {selectedBooking.days_snapshot} Days / {selectedBooking.nights_snapshot} Nights •
                  Departure: {formatDate(selectedBooking.start_date)} ({selectedBooking.travel_month}
                  )
                </p>
                <p className="text-xs text-slate-600">
                  Group Size: <strong>{selectedBooking.num_travelers} travelers</strong>
                </p>
                {selectedBooking.special_requests && (
                  <div className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                    <strong>Special Request:</strong> {selectedBooking.special_requests}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 rounded-2xl border border-stone-200 p-4 text-xs">
                <p className="mb-2 font-semibold uppercase tracking-wider text-slate-400">
                  Billing Snapshot
                </p>
                <div className="flex justify-between text-slate-600">
                  <span>Base Rate / Person</span>
                  <span>{formatINR(selectedBooking.base_price_snapshot)}</span>
                </div>
                {parseFloat(selectedBooking.food_surcharge_snapshot) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Non-Veg Surcharge / Person</span>
                    <span>{formatINR(selectedBooking.food_surcharge_snapshot)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatINR(selectedBooking.subtotal_amount)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST (5%)</span>
                  <span>{formatINR(selectedBooking.tax_amount)}</span>
                </div>
                <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Total Collected</span>
                  <span className="text-[#D95D39]">{formatINR(selectedBooking.total_amount)}</span>
                </div>
              </div>

              {statusError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {statusError}
                </div>
              )}
            </div>

            {selectedBooking.status !== "CANCELLED" && (
              <div className="mt-6 border-t border-stone-200 pt-4">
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
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {statusMutation.isPending ? "Updating..." : "Mark Trip as Completed"}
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
                    className="w-full rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-stone-100 disabled:opacity-60"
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