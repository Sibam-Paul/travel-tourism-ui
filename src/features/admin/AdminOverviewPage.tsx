import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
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
  const bookings = useMemo(() => data?.bookings ?? [], [data?.bookings]);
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
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Admin Overview
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Account presence, catalog inventory, and platform-wide bookings.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3.5 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <Link
            to="/admin/users"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3.5 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
          >
            <Users className="h-4 w-4 text-accent-link" aria-hidden="true" />
            <span>Users &amp; Access</span>
          </Link>
          <Link
            to="/admin/destinations"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Destination</span>
          </Link>
          <Link
            to="/admin/packages"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Agency / Package</span>
          </Link>
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
        >
          {extractApiError(error, "Could not load admin overview.")}
        </div>
      )}

      {/* Session Activity Banner */}
      <div className="overflow-hidden rounded-xl border border-line bg-card">
        <div className="flex flex-col justify-between gap-2 border-b border-line bg-subtle px-4 py-3 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-secondary">
            <span
              className="h-2 w-2 rounded-full bg-emerald-700 dark:bg-emerald-300"
              aria-hidden="true"
            />
            <span>Session Activity (Active in last 15 min)</span>
          </div>
          <Link
            to="/admin/users"
            className="inline-flex items-center text-xs font-semibold text-accent-link hover:underline"
          >
            Manage Roles, Revocations &amp; Passwords
          </Link>
        </div>

        <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="p-4 sm:p-5">
            <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
              <span>Online Now</span>
              <Activity
                className="h-4 w-4 text-emerald-700 dark:text-emerald-300"
                aria-hidden="true"
              />
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
              {presence?.online_now ?? 0}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {presence?.online_admins ?? 0} admin · {presence?.online_agencies ?? 0} agency ·{" "}
              {presence?.online_tourists ?? 0} tourist
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
              <span>Agencies Online</span>
              <Building2 className="h-4 w-4 text-sky-700 dark:text-sky-300" aria-hidden="true" />
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
              {presence?.online_agencies ?? 0}
              <span className="text-sm font-normal text-ink-muted">
                {" "}
                / {presence?.active_agencies ?? kpis?.total_agencies ?? 0} active
              </span>
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {presence?.total_agencies ?? kpis?.total_agencies ?? 0} total agency accounts
            </p>
          </div>

          <div className="border-t border-line p-4 sm:p-5 lg:border-t-0">
            <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
              <span>Registered Tourists</span>
              <Users className="h-4 w-4 text-accent-link" aria-hidden="true" />
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
              {presence?.total_tourists ?? 0}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {presence?.online_tourists ?? 0} currently logged in
            </p>
          </div>

          <div className="border-t border-line p-4 sm:p-5 lg:border-t-0">
            <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
              <span>Revoked / Suspended</span>
              <ShieldAlert
                className="h-4 w-4 text-red-700 dark:text-red-300"
                aria-hidden="true"
              />
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
              {presence?.revoked_accounts ?? 0}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {presence?.active_accounts ?? 0} of {presence?.total_users ?? 0} accounts active
            </p>
          </div>
        </div>
      </div>

      {/* Hairline-Divided Catalog & Revenue Metric Strip */}
      <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-card sm:grid-cols-3 xl:grid-cols-6">
        <div className="border-b border-r border-line p-4 xl:border-b-0">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Destinations</span>
            <MapPin className="h-3.5 w-3.5 text-accent-link" aria-hidden="true" />
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-ink sm:text-2xl">
            {kpis?.active_destinations ?? 0}
            <span className="text-xs font-normal text-ink-muted">
              {" "}
              / {kpis?.total_destinations ?? 0}
            </span>
          </p>
        </div>

        <div className="border-b border-line p-4 sm:border-r xl:border-b-0">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Agencies</span>
            <Building2
              className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300"
              aria-hidden="true"
            />
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-ink sm:text-2xl">
            {kpis?.total_agencies ?? 0}
          </p>
        </div>

        <div className="border-b border-r border-line p-4 sm:border-r-0 xl:border-b-0 xl:border-r">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Packages</span>
            <Package className="h-3.5 w-3.5 text-sky-700 dark:text-sky-300" aria-hidden="true" />
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-ink sm:text-2xl">
            {kpis?.total_packages ?? 0}
          </p>
        </div>

        <div className="border-b border-line p-4 sm:border-b-0 sm:border-r">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Active Trips</span>
            <Compass className="h-3.5 w-3.5 text-accent-link" aria-hidden="true" />
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-ink sm:text-2xl">
            {kpis?.active_bookings ?? 0}
          </p>
        </div>

        <div className="border-r border-line p-4">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Travelers</span>
            <Users className="h-3.5 w-3.5 text-sky-700 dark:text-sky-300" aria-hidden="true" />
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-ink sm:text-2xl">
            {kpis?.total_travelers ?? 0}
          </p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Gross Value</span>
            <IndianRupee
              className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300"
              aria-hidden="true"
            />
          </p>
          <p className="mt-2 truncate font-mono text-lg font-semibold tabular-nums text-ink sm:text-xl">
            {formatINR(kpis?.gross_revenue)}
          </p>
        </div>
      </div>

      {/* Master Bookings Monitor */}
      <div className="overflow-hidden rounded-xl border border-line bg-card">
        <div className="flex flex-col justify-between gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <h2 className="text-base font-semibold text-ink">
            All Platform Bookings (
            <span className="font-mono tabular-nums">{filteredBookings.length}</span>)
          </h2>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <label htmlFor="admin-bookings-search" className="sr-only">
                Search platform bookings
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="admin-bookings-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ref, tourist, place, agency..."
                className="min-h-10 w-full rounded-lg border border-control bg-input py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none sm:w-64"
              />
            </div>

            <div>
              <label htmlFor="admin-bookings-status" className="sr-only">
                Filter bookings by status
              </label>
              <select
                id="admin-bookings-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-xs text-ink transition-colors duration-150 focus:border-accent focus:outline-none sm:w-auto"
              >
                <option value="">All Statuses</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-subtle" />
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-secondary">
            No bookings match your search.
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Card Stack */}
            <div className="divide-y divide-line lg:hidden">
              {filteredBookings.map((b) => (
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
                        {b.tourist_email}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusPill(
                        b.status
                      )}`}
                    >
                      {b.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-subtle p-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-ink-muted">Destination</p>
                      <p className="mt-0.5 truncate font-semibold text-ink">{b.destination_name}</p>
                      <p className="truncate text-ink-secondary">{b.agency_name}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-ink-muted">Departure</p>
                      <p className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                        {formatDate(b.start_date)}
                      </p>
                      <p className="font-mono tabular-nums text-ink-secondary">
                        {b.days_snapshot}D / {b.nights_snapshot}N
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                        {b.num_travelers}p
                      </span>
                      <FoodBadge value={b.selected_food} />
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                      {formatINR(b.total_amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Operational Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-subtle text-xs font-semibold text-ink-secondary">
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
                <tbody className="divide-y divide-line">
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="transition-colors duration-150 hover:bg-subtle">
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold tabular-nums text-ink-secondary">
                        {b.booking_ref}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-ink">{b.tourist_name}</p>
                        <p className="font-mono text-xs text-ink-muted">{b.tourist_email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-ink">{b.destination_name}</p>
                        <p className="text-xs text-ink-secondary">{b.agency_name}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                        <p className="font-mono font-medium tabular-nums text-ink">
                          {formatDate(b.start_date)}
                        </p>
                        <p className="font-mono tabular-nums text-ink-muted">
                          {b.days_snapshot}D / {b.nights_snapshot}N
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                            {b.num_travelers}p
                          </span>
                          <FoodBadge value={b.selected_food} />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-ink">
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
          </>
        )}
      </div>
    </div>
  );
}
