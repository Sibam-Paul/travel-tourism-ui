import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus, RefreshCw, Search } from "lucide-react";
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
      return "border border-emerald-700/20 bg-emerald-50/75 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300";
    }
    if (status === "COMPLETED") {
      return "border border-sky-700/20 bg-sky-50/75 text-sky-800 dark:border-sky-400/20 dark:bg-[#172530] dark:text-sky-300";
    }
    return "border border-line bg-subtle text-ink-secondary";
  };

  const statusLabel = (status: BookingStatus) =>
    status === "CONFIRMED" ? "Confirmed" : status === "COMPLETED" ? "Completed" : "Cancelled";

  return (
    <div className="animate-editorial-enter space-y-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            Platform Overview
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Account presence, catalog inventory, and platform bookings.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3.5 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-ink-muted ${isRefreshing ? "animate-spin" : ""}`}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <Link
            to="/admin/catalog"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Publish listing</span>
          </Link>
        </div>
      </header>

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-700/25 bg-red-50/80 p-4 text-sm text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
        >
          {extractApiError(error, "Could not load admin overview.")}
        </div>
      )}

      {/* Session Presence Strip */}
      <section className="overflow-hidden rounded-2xl border border-line bg-card">
        <div className="flex flex-col justify-between gap-2 border-b border-line bg-subtle/60 px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
            <span
              className="h-2 w-2 rounded-full bg-emerald-700 dark:bg-emerald-300"
              aria-hidden="true"
            />
            <span>Session activity (last 15 min)</span>
          </div>
          <Link
            to="/admin/users"
            className="text-xs font-medium text-accent-link hover:underline"
          >
            Manage directory &amp; access
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-card p-5">
            <p className="text-xs text-ink-muted">Online now</p>
            <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-ink">
              {presence?.online_now ?? 0}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {presence?.online_admins ?? 0} admin · {presence?.online_agencies ?? 0} agency ·{" "}
              {presence?.online_tourists ?? 0} tourist
            </p>
          </div>

          <div className="bg-card p-5">
            <p className="text-xs text-ink-muted">Agencies online</p>
            <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-ink">
              {presence?.online_agencies ?? 0}
              <span className="ml-1 text-sm font-normal text-ink-muted">
                / {presence?.active_agencies ?? kpis?.total_agencies ?? 0}
              </span>
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {presence?.total_agencies ?? kpis?.total_agencies ?? 0} total agencies
            </p>
          </div>

          <div className="bg-card p-5">
            <p className="text-xs text-ink-muted">Registered tourists</p>
            <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-ink">
              {presence?.total_tourists ?? 0}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {presence?.online_tourists ?? 0} online right now
            </p>
          </div>

          <div className="bg-card p-5">
            <p className="text-xs text-ink-muted">Revoked accounts</p>
            <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-ink">
              {presence?.revoked_accounts ?? 0}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {presence?.active_accounts ?? 0} of {presence?.total_users ?? 0} active
            </p>
          </div>
        </div>
      </section>

      {/* Catalog & Booking Totals Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3 xl:grid-cols-6">
        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Destinations</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink">
            {kpis?.active_destinations ?? 0}
            <span className="ml-1 text-xs font-normal text-ink-muted">
              / {kpis?.total_destinations ?? 0}
            </span>
          </p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Agencies</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink">
            {kpis?.total_agencies ?? 0}
          </p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Plans</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink">
            {kpis?.total_packages ?? 0}
          </p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Active trips</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink">
            {kpis?.active_bookings ?? 0}
          </p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Travelers</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink">
            {kpis?.total_travelers ?? 0}
          </p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Gross volume</p>
          <p className="mt-1.5 truncate font-mono text-2xl font-medium tabular-nums text-accent-link">
            {formatINR(kpis?.gross_revenue)}
          </p>
        </div>
      </div>

      {/* Master Bookings Monitor */}
      <section className="overflow-hidden rounded-2xl border border-line bg-card">
        <div className="flex flex-col justify-between gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display text-xl font-normal tracking-tight text-ink">
              Platform Bookings
            </h2>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {filteredBookings.length}
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <label htmlFor="admin-bookings-search" className="sr-only">
                Search platform bookings
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                id="admin-bookings-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ref, guest, place"
                className="min-h-10 w-full rounded-lg border border-line bg-input py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none sm:w-60"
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
                className="min-h-10 w-full rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-xs text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none sm:w-auto"
              >
                <option value="">All statuses</option>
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
              <div key={i} className="h-14 rounded-xl bg-subtle" />
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-secondary">
            No bookings match your search.
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Stack */}
            <div className="divide-y divide-line lg:hidden">
              {filteredBookings.map((b) => (
                <div key={b.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs tabular-nums text-ink-muted">
                        {b.booking_ref}
                      </span>
                      <p className="mt-0.5 truncate text-sm font-medium text-ink">
                        {b.tourist_name}
                      </p>
                      <p className="truncate font-mono text-xs text-ink-muted">{b.tourist_email}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${statusPill(
                        b.status
                      )}`}
                    >
                      {statusLabel(b.status)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-subtle px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="text-ink-muted">Destination</p>
                      <p className="mt-0.5 truncate font-medium text-ink">{b.destination_name}</p>
                      <p className="truncate text-ink-secondary">{b.agency_name}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-ink-muted">Departure</p>
                      <p className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                        {formatDate(b.start_date)}
                      </p>
                      <p className="font-mono tabular-nums text-ink-secondary">
                        {b.days_snapshot}D / {b.nights_snapshot}N
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium tabular-nums text-ink">
                        {b.num_travelers}p
                      </span>
                      <FoodBadge value={b.selected_food} />
                    </div>
                    <span className="font-mono text-sm font-medium tabular-nums text-ink">
                      {formatINR(b.total_amount)}
                    </span>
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
                    <th className="px-4 py-3">Destination &amp; agency</th>
                    <th className="px-4 py-3">Departure</th>
                    <th className="px-4 py-3">Group / meal</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="transition-colors duration-150 hover:bg-subtle/60">
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs tabular-nums text-ink-muted">
                        {b.booking_ref}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-ink">{b.tourist_name}</p>
                        <p className="font-mono text-xs text-ink-muted">{b.tourist_email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-ink">{b.destination_name}</p>
                        <p className="text-xs text-ink-secondary">{b.agency_name}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                        <p className="font-mono tabular-nums text-ink">
                          {formatDate(b.start_date)}
                        </p>
                        <p className="font-mono tabular-nums text-ink-muted">
                          {b.days_snapshot}D / {b.nights_snapshot}N
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-medium tabular-nums text-ink">
                            {b.num_travelers}p
                          </span>
                          <FoodBadge value={b.selected_food} />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-medium tabular-nums text-ink">
                        {formatINR(b.total_amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusPill(
                            b.status
                          )}`}
                        >
                          {statusLabel(b.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
