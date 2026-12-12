// src/features/tourist/ExploreDestinationsPage.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Compass, Search } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { resolveDestinationImage } from "@/lib/destinationImages";
import { formatINR } from "@/lib/formatters";
import type { Destination } from "@/types";

const MONTHS = [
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

export function ExploreDestinationsPage() {
  const [search, setSearch] = useState("");
  const [food, setFood] = useState("");
  const [month, setMonth] = useState("");

  const {
    data: destinations = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["destinations", search, food, month],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (food) params.food = food;
      if (month) params.month = month;
      const res = await api.get<Destination[]>("/destinations/", { params });
      return res.data;
    },
  });

  const hasFilters = Boolean(search.trim() || food || month);

  return (
    <div className="space-y-6">
      {/* Header & Destination Filter Bar */}
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Explore Destinations
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Pick a destination to compare verified travel agencies, seasonal timelines, stays, and
            per-person INR plans.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-line bg-card p-3 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search destination or state (e.g., Kashmir, Goa, Nagaland)..."
              className="min-h-10 w-full rounded-lg border border-control bg-input py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
            />
          </div>

          <select
            value={food}
            onChange={(e) => setFood(e.target.value)}
            aria-label="Filter destinations by meal preference"
            className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none sm:col-span-3"
          >
            <option value="">All Meal Types</option>
            <option value="VEG">Pure Veg Friendly</option>
            <option value="NON_VEG">Non-Veg Available</option>
          </select>

          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Filter destinations by departure month"
            className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none sm:col-span-3"
          >
            <option value="">Any Departure Month</option>
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
        >
          {extractApiError(error, "Could not load destinations.")}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-xl bg-subtle" />
          ))}
        </div>
      ) : destinations.length === 0 ? (
        <div className="rounded-xl border border-line bg-card p-12 text-center">
          <Compass className="mx-auto h-8 w-8 text-ink-muted" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-ink">No matching destinations</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Try another month, meal preference, or search term.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFood("");
                setMonth("");
              }}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-4 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">
              Destinations (<span className="font-mono tabular-nums">{destinations.length}</span>)
            </h2>
            <span className="text-xs text-ink-muted">
              Select a destination to compare agencies &amp; seasonal plans
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((dest) => {
              const photoUrl = resolveDestinationImage(dest);
              const planCount = dest.package_count ?? dest.agency_count;
              const destQuery = new URLSearchParams();
              if (month) destQuery.set("month", month);
              if (food) destQuery.set("food", food);
              const destHref = destQuery.toString()
                ? `/destinations/${dest.slug}?${destQuery.toString()}`
                : `/destinations/${dest.slug}`;

              return (
                <Link
                  key={dest.id}
                  to={destHref}
                  className="group flex flex-col overflow-hidden rounded-xl border border-line bg-card transition-colors duration-150 hover:border-control"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-subtle">
                    <img
                      src={photoUrl}
                      alt={`${dest.name}, ${dest.state}`}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                    <span className="absolute left-3 top-3 rounded-lg bg-black/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                      {dest.state}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold text-ink">{dest.name}</h3>
                        <ArrowRight
                          className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent-link"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                        {dest.tagline || dest.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-end justify-between border-t border-line pt-3">
                      <div className="space-y-0.5 text-xs text-ink-muted">
                        <p className="font-mono tabular-nums text-ink-secondary">
                          {dest.agency_count}{" "}
                          {dest.agency_count === 1 ? "agency" : "agencies"} · {planCount}{" "}
                          {planCount === 1 ? "plan" : "plans"}
                        </p>
                        <p className="text-[11px]">Best: {dest.best_season}</p>
                      </div>

                      <div className="text-right">
                        <p className="text-[11px] text-ink-muted">Starting from</p>
                        <p className="font-mono text-sm font-semibold tabular-nums text-accent-link">
                          {formatINR(dest.min_price)}
                        </p>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}