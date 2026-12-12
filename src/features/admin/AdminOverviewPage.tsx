import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  Building2,
  Compass,
  IndianRupee,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/formatters";
import { FoodBadge } from "@/components/FoodBadge";
import type { AdminUsersResponse, Booking, BookingStatus } from "@/types";

interface AdminOverviewResponse {
  kpis: {
    total_destinations: number;
    active_destinations: number;
    total_agencies: number;
    total_packages: number;
    active_bookings: number;
    total_travelers: number;
    gross_revenue: string;
  };
  bookings: Booking[];
}

export function AdminOverviewPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const {
    data,
    isLoading,
    isFetching: isFetchingOverview,
    isError,
    error,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      const res = await api.get<AdminOverviewResponse>("/admin/overview/");
      return res.data;
    },
  });

  const {
    data: usersData,
    isFetching: isFetchingUsers,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: ["admin-users-summary"],
    queryFn: async () => {
      const res = await api.get<AdminUsersResponse>("/admin/users/");
      return res.data;
    },
  });

  const isRefreshing = isFetchingOverview || isFetchingUsers;

  const handleManualRefresh = () => {
    refetchOverview();
    refetchUsers();
  };

  const kpis = data?.kpis;
  const bookings = data?.bookings ?? [];
  const presence = usersData?.summary;

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.booking_ref.toLowerCase().includes(q) ||
        (b.tourist_name || "").toLowerCase().includes(q) ||
        (b.destination_name || "").toLowerCase().includes(q) ||
        (b.agency_name || "").toLowerCase().includes(q)
      );
    });
  }, [bookings, search, statusFilter]);

  const statusPill = (status: BookingStatus) => {
    if (status === "CONFIRMED") return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    if (status === "COMPLETED") return "bg-sky-50 text-sky-700 ring-1 ring-sky-200";
    return "bg-stone-100 text-slate-500 ring-1 ring-stone-200";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D95D39]">
            Platform Operations
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Admin Overview</h1>
          <p className="mt-1 text-sm text-slate-600">
            User &amp; agency presence, access control, catalog health, and bookings.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-stone-100"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-stone-100"
          >
            <Users className="h-4 w-4 text-[#D95D39]" />
            Users &amp; Access
          </Link>
          <Link
            to="/admin/destinations"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D95D39] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#c24e2c]"
          >
            <Plus className="h-4 w-4" />
            Add Destination
          </Link>
          <Link
            to="/admin/packages"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Add Agency / Package
          </Link>
        </div>
      </div>

      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {extractApiError(error, "Could not load admin overview.")}
        </div>
      )}

      {/* Session Activity Banner */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-[#FAF9F6] px-5 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            Session Activity (Active in last 15 min)
          </div>
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#D95D39] hover:underline"
          >
            Manage Roles, Revocations &amp; Passwords
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid divide-y divide-stone-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="p-5">
            <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Online Now <Activity className="h-4 w-4 text-emerald-600" />
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-900">
              {presence?.online_now ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {presence?.online_admins ?? 0} admin · {presence?.online_agencies ?? 0} agency ·{" "}
              {presence?.online_tourists ?? 0} tourist
            </p>
          </div>

          <div className="p-5">
            <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Agencies Using Site <Building2 className="h-4 w-4 text-sky-600" />
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-900">
              {presence?.online_agencies ?? 0}
              <span className="text-sm font-normal text-slate-400">
                {" "}
                / {presence?.active_agencies ?? kpis?.total_agencies ?? 0} active
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {presence?.total_agencies ?? kpis?.total_agencies ?? 0} total agency accounts
            </p>
          </div>

          <div className="p-5">
            <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Registered Tourists <Users className="h-4 w-4 text-indigo-600" />
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-900">
              {presence?.total_tourists ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {presence?.online_tourists ?? 0} currently logged in
            </p>
          </div>

          <div className="p-5">
            <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Revoked / Suspended <ShieldAlert className="h-4 w-4 text-red-600" />
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-900">
              {presence?.revoked_accounts ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {presence?.active_accounts ?? 0} of {presence?.total_users ?? 0} accounts active
            </p>
          </div>
        </div>
      </div>

      {/* Hairline-Divided Catalog & Revenue Metric Strip */}
      <div className="grid divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-3 xl:grid-cols-6 xl:divide-y-0">
        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Destinations <MapPin className="h-3.5 w-3.5 text-[#D95D39]" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {kpis?.active_destinations ?? 0}
            <span className="text-xs font-normal text-slate-400">
              {" "}
              / {kpis?.total_destinations ?? 0}
            </span>
          </p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Agencies <Building2 className="h-3.5 w-3.5 text-emerald-600" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {kpis?.total_agencies ?? 0}
          </p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Packages <Package className="h-3.5 w-3.5 text-sky-600" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {kpis?.total_packages ?? 0}
          </p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Active Trips <Compass className="h-3.5 w-3.5 text-indigo-600" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {kpis?.active_bookings ?? 0}
          </p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Travelers <Users className="h-3.5 w-3.5 text-purple-600" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {kpis?.total_travelers ?? 0}
          </p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Gross Value <IndianRupee className="h-3.5 w-3.5 text-amber-600" />
          </p>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-slate-900">
            {formatINR(kpis?.gross_revenue)}
          </p>
        </div>
      </div>

      {/* Master Bookings Monitor */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-stone-100 p-4 sm:flex-row sm:items-center">
          <h2 className="text-base font-bold text-slate-900">
            All Platform Bookings ({filteredBookings.length})
          </h2>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ref, tourist, place, agency..."
                className="w-full rounded-xl border border-stone-300 py-1.5 pl-9 pr-3 text-xs focus:border-slate-900 focus:outline-none sm:w-64"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-stone-100" />
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No bookings match your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-[#FAF9F6] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Tourist</th>
                  <th className="px-4 py-3">Destination &amp; Agency</th>
                  <th className="px-4 py-3">Departure</th>
                  <th className="px-4 py-3">Group / Food</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-stone-50">
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-bold text-slate-700">
                      {b.booking_ref}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{b.tourist_name}</p>
                      <p className="text-xs text-slate-500">{b.tourist_email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{b.destination_name}</p>
                      <p className="text-xs text-slate-500">{b.agency_name}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                      <p className="font-medium text-slate-900">{formatDate(b.start_date)}</p>
                      <p className="text-slate-500">
                        {b.days_snapshot}D / {b.nights_snapshot}N
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold tabular-nums text-slate-800">
                          {b.num_travelers}p
                        </span>
                        <FoodBadge value={b.selected_food} />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-bold tabular-nums text-slate-900">
                      {formatINR(b.total_amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusPill(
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
    </div>
  );
}