// src/features/tourist/ExplorePage.tsx
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, RotateCcw, Search } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { resolveDestinationImage } from "@/lib/destinationImages";
import { formatINR } from "@/lib/formatters";
import {
  BUDGET_FILTER_OPTIONS,
  MEAL_FILTER_OPTIONS,
  MONTH_FILTER_OPTIONS,
} from "@/lib/selectOptions";
import { AppSelect } from "@/components/AppSelect";
import { DestinationImage } from "@/components/DestinationImage";
import type { Destination } from "@/types";

type ExtendedDestination = Destination & {
  available_months?: string[];
  food_options?: string[];
};

function matchesBudget(minPriceRaw: string | number | null | undefined, budget: string): boolean {
  if (!budget) return true;
  const price = Number(minPriceRaw ?? 0);
  if (!Number.isFinite(price) || price <= 0) return false;
  if (budget === "under_30k") return price < 30000;
  if (budget === "30k_45k") return price >= 30000 && price <= 45000;
  if (budget === "above_45k") return price > 45000;
  return true;
}

export function ExplorePage() {
  const [search, setSearch] = useState("");
  const [budget, setBudget] = useState("");
  const [meal, setMeal] = useState("");
  const [month, setMonth] = useState("");

  const {
    data: destinations = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["destinations", meal, month],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (meal) params.food = meal;
      if (month) params.month = month;
      const res = await api.get<ExtendedDestination[]>("/destinations/", { params });
      return res.data;
    },
  });

  const hasActiveFilters = Boolean(search.trim() || budget || meal || month);

  const filteredDestinations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return destinations.filter((d) => {
      if (d.is_active === false) return false;
      if (q && !`${d.name} ${d.state} ${d.tagline || ""}`.toLowerCase().includes(q)) {
        return false;
      }
      if (!matchesBudget(d.min_price, budget)) return false;
      if (month && Array.isArray(d.available_months) && d.available_months.length > 0) {
        if (!d.available_months.includes(month)) return false;
      }
      if (meal && Array.isArray(d.food_options) && d.food_options.length > 0) {
        const hasMeal =
          d.food_options.includes(meal) ||
          (meal !== "BOTH" && d.food_options.includes("BOTH"));
        if (!hasMeal) return false;
      }
      return true;
    });
  }, [destinations, search, budget, meal, month]);

  const affordableDestinations = useMemo(
    () =>
      destinations.filter(
        (d) =>
          d.is_active !== false &&
          d.min_price !== null &&
          d.min_price !== undefined &&
          Number(d.min_price) > 0 &&
          Number(d.min_price) < 30000
      ),
    [destinations]
  );

  const resetFilters = () => {
    setSearch("");
    setBudget("");
    setMeal("");
    setMonth("");
  };

  const buildDestLink = (slug: string) =>
    month ? `/destinations/${slug}?month=${encodeURIComponent(month)}` : `/destinations/${slug}`;

  return (
    <div className="animate-editorial-enter space-y-6 pb-24 sm:space-y-8 md:pb-10">
      {/* Header */}
      <header className="space-y-1.5">
        <h1 className="font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
          Explore Destinations
        </h1>
        <p className="max-w-2xl text-xs leading-relaxed text-ink-secondary sm:text-sm">
          Compare regional agencies, departure windows, overnight stays, and per-person plans
          across India.
        </p>
      </header>

      {/* Compact Mobile-First Search & 3-Column Filter Strip */}
      <section aria-label="Filter destinations" className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-12 sm:gap-2.5">
          <div className="relative col-span-3 sm:col-span-5">
            <label htmlFor="explore-search" className="sr-only">
              Search destination or state
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              id="explore-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search destination or state"
              className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-9 pr-3 text-base text-ink placeholder:text-ink-muted transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none sm:min-h-10 sm:text-sm"
            />
          </div>

          <div className="col-span-1 sm:col-span-3">
            <AppSelect
              id="explore-budget"
              ariaLabel="Filter by budget"
              sheetTitle="Budget per person"
              compactMobile
              value={budget}
              onChange={setBudget}
              options={BUDGET_FILTER_OPTIONS}
            />
          </div>

          <div className="col-span-1 sm:col-span-2">
            <AppSelect
              id="explore-meal"
              ariaLabel="Filter by meals"
              sheetTitle="Meal preference"
              compactMobile
              value={meal}
              onChange={setMeal}
              options={MEAL_FILTER_OPTIONS}
            />
          </div>

          <div className="col-span-1 sm:col-span-2">
            <AppSelect
              id="explore-month"
              ariaLabel="Filter by travel month"
              sheetTitle="Travel month"
              compactMobile
              value={month}
              onChange={setMonth}
              options={MONTH_FILTER_OPTIONS}
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
            <span className="font-mono tabular-nums">
              Showing {filteredDestinations.length}{" "}
              {filteredDestinations.length === 1 ? "destination" : "destinations"}
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-accent-link hover:bg-subtle"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          </div>
        )}
      </section>

      {/* Error State */}
      {isError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-700/25 bg-red-50/80 p-6 text-center dark:border-red-400/25 dark:bg-[#291B1A]"
        >
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {extractApiError(error, "Could not load destinations.")}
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

      {/* Loading Skeletons */}
      {isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-72 rounded-2xl border border-line bg-subtle" />
          ))}
        </div>
      )}

      {/* Curated Affordable Escapes Shelf (shown when browsing unfiltered) */}
      {!isLoading && !isError && !hasActiveFilters && affordableDestinations.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
                Affordable Escapes ·{" "}
                <span className="whitespace-nowrap">Under ₹30,000</span>
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">
                Lowest per-person multi-day trips across verified agencies
              </p>
            </div>

            <button
              type="button"
              onClick={() => setBudget("under_30k")}
              className="inline-flex min-h-9 items-center gap-1 self-start text-xs font-medium text-accent-link hover:underline sm:self-auto"
            >
              <span>View all {affordableDestinations.length}</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {affordableDestinations.slice(0, 3).map((dest) => (
              <DestinationCard key={dest.id} destination={dest} to={buildDestLink(dest.slug)} />
            ))}
          </div>
        </section>
      )}

      {/* Main Catalog Grid */}
      {!isLoading && !isError && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-normal tracking-tight text-ink">
              {hasActiveFilters ? "Matching Destinations" : "All Indian Destinations"}
            </h2>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {filteredDestinations.length} places
            </span>
          </div>

          {filteredDestinations.length === 0 ? (
            <div className="rounded-2xl border border-line bg-card p-8 text-center">
              <p className="font-display text-xl font-normal text-ink">
                No destinations match those filters
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Try clearing your budget, meal, or month selection to view all active circuits.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-medium text-accent-ink hover:bg-accent-hover"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Clear filters</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDestinations.map((dest) => (
                <DestinationCard
                  key={dest.id}
                  destination={dest}
                  to={buildDestLink(dest.slug)}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function DestinationCard({
  destination: d,
  to,
}: {
  destination: ExtendedDestination;
  to: string;
}) {
  return (
    <Link
      to={to}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition-colors duration-150 hover:border-accent/50 active:scale-[0.99]"
    >
      <div className="relative">
        <DestinationImage
          name={d.name}
          state={d.state}
          imageKey={d.image_key}
          imageUrl={resolveDestinationImage(d)}
          className="h-44 w-full sm:h-48"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#141311]/90 via-[#141311]/40 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute bottom-3 left-3.5 right-3.5">
          <p className="text-[11px] font-medium text-[#E8C89E]">{d.state}</p>
          <h3 className="mt-0.5 truncate font-display text-2xl font-normal text-[#EFE9DE]">
            {d.name}
          </h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        {d.tagline && (
          <p className="line-clamp-2 text-xs leading-relaxed text-ink-secondary">{d.tagline}</p>
        )}

        <div className="flex items-end justify-between gap-2 border-t border-line pt-3">
          <div>
            <p className="text-[11px] text-ink-muted">Starts from</p>
            <p className="font-mono text-base font-medium tabular-nums text-ink">
              {d.min_price ? formatINR(d.min_price) : "View plans"}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[11px] tabular-nums text-ink-secondary">
              {d.agency_count} {d.agency_count === 1 ? "agency" : "agencies"}
            </p>
            <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-accent-link">
              <span>Compare</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
