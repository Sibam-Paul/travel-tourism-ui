// src/features/tourist/ExploreDestinationsPage.tsx
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpDown, Compass, Search, Wallet } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { resolveDestinationImage } from "@/lib/destinationImages";
import { formatINR } from "@/lib/formatters";
import type {
  BudgetTier,
  Destination,
  DestinationSortOption,
  FoodOption,
} from "@/types";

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

const VALID_FOODS = new Set<string>(["VEG", "NON_VEG", "BOTH"]);
const VALID_BUDGETS = new Set<string>(["affordable", "mid", "premium"]);
const VALID_SORTS = new Set<string>([
  "newest",
  "oldest",
  "price_asc",
  "price_desc",
  "name_asc",
]);

export function ExploreDestinationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") ?? "";
  const rawFood = (searchParams.get("food") ?? "").toUpperCase();
  const food: "" | FoodOption = VALID_FOODS.has(rawFood) ? (rawFood as FoodOption) : "";
  const rawBudget = (searchParams.get("budget") ?? "").toLowerCase();
  const budget: BudgetTier = VALID_BUDGETS.has(rawBudget) ? (rawBudget as BudgetTier) : "";
  const month = searchParams.get("month") ?? "";
  const rawSort = (searchParams.get("sort") ?? "newest").toLowerCase();
  const sort: DestinationSortOption = VALID_SORTS.has(rawSort)
    ? (rawSort as DestinationSortOption)
    : "newest";

  const updateParam = (key: string, value: string, defaultValue = "") => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === defaultValue) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const applyAffordableView = () => {
    const next = new URLSearchParams(searchParams);
    next.set("budget", "affordable");
    next.set("sort", "price_asc");
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    const next = new URLSearchParams();
    if (sort !== "newest") next.set("sort", sort);
    setSearchParams(next, { replace: true });
  };

  const hasFilters = Boolean(search.trim() || food || month || budget);

  // Main destinations query
  const {
    data: destinations = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["destinations", search, food, month, budget, sort],
    queryFn: async () => {
      const params: Record<string, string> = { sort };
      if (search.trim()) params.search = search.trim();
      if (food) params.food = food;
      if (month) params.month = month;
      if (budget) params.budget = budget;
      const res = await api.get<Destination[]>("/destinations/", { params });
      return res.data;
    },
  });

  // Curated Affordable spotlight (Under ₹30,000, sorted lowest price first)
  const { data: affordableDestinations = [] } = useQuery({
    queryKey: ["destinations", "affordable-spotlight"],
    enabled: !hasFilters,
    queryFn: async () => {
      const res = await api.get<Destination[]>("/destinations/", {
        params: { budget: "affordable", sort: "price_asc" },
      });
      return res.data;
    },
  });

  const buildDestinationHref = (slug: string, overrideBudget?: BudgetTier) => {
    const destQuery = new URLSearchParams();
    const activeBudget = overrideBudget ?? budget;
    if (month) destQuery.set("month", month);
    if (food) destQuery.set("food", food);
    if (activeBudget) destQuery.set("budget", activeBudget);
    const qs = destQuery.toString();
    return qs ? `/destinations/${slug}?${qs}` : `/destinations/${slug}`;
  };

  return (
    <div className="space-y-8">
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

        <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-line bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => updateParam("search", e.target.value)}
              placeholder="Search place or state..."
              className="min-h-10 w-full rounded-lg border border-control bg-input py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
            />
          </div>

          <select
            value={budget}
            onChange={(e) => updateParam("budget", e.target.value)}
            aria-label="Filter destinations by per-person budget"
            className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
          >
            <option value="">Any Budget (INR)</option>
            <option value="affordable">Affordable (Under ₹30,000)</option>
            <option value="mid">Mid-Range (₹30,000 – ₹45,000)</option>
            <option value="premium">Premium (Above ₹45,000)</option>
          </select>

          <select
            value={food}
            onChange={(e) => updateParam("food", e.target.value)}
            aria-label="Filter destinations by meal preference"
            className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
          >
            <option value="">All Meal Types</option>
            <option value="VEG">Pure Veg</option>
            <option value="NON_VEG">Non-Veg</option>
            <option value="BOTH">Veg &amp; Non-Veg (Both)</option>
          </select>

          <select
            value={month}
            onChange={(e) => updateParam("month", e.target.value)}
            aria-label="Filter destinations by departure month"
            className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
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

      {/* Curated Affordable Section (shown on default unfiltered view) */}
      {!hasFilters && affordableDestinations.length > 0 && (
        <section className="space-y-3.5 rounded-xl border border-line bg-subtle p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wallet
                className="h-4 w-4 text-emerald-700 dark:text-emerald-300"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Affordable Escapes · Under ₹30,000
                </h2>
                <p className="text-xs text-ink-muted">
                  Lowest per-person 5+ day itineraries across verified agencies
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={applyAffordableView}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent-link hover:underline"
            >
              <span>
                View all {affordableDestinations.length} affordable
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {affordableDestinations.slice(0, 3).map((dest) => {
              const photoUrl = resolveDestinationImage(dest);
              const planCount = dest.package_count ?? dest.agency_count;

              return (
                <Link
                  key={`affordable-${dest.id}`}
                  to={buildDestinationHref(dest.slug, "affordable")}
                  className="group flex flex-col overflow-hidden rounded-xl border border-line bg-card transition-colors duration-150 hover:border-control"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-subtle">
                    <img
                      src={photoUrl}
                      alt={`${dest.name}, ${dest.state}`}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                    <span className="absolute left-3 top-3 rounded-lg bg-black/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                      {dest.state}
                    </span>
                    <span className="absolute right-3 top-3 rounded-lg bg-emerald-700/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                      Under ₹30k
                    </span>
                  </div>

                  <div className="flex flex-1 items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-ink">{dest.name}</h3>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                        {dest.agency_count} {dest.agency_count === 1 ? "agency" : "agencies"} ·{" "}
                        {planCount} {planCount === 1 ? "budget plan" : "budget plans"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[10px] text-ink-muted">From</p>
                      <p className="font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {formatINR(dest.min_price)}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Destinations Grid + Sort Control */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="text-base font-semibold text-ink">
              {budget === "affordable"
                ? "Affordable Destinations"
                : budget === "mid"
                  ? "Mid-Range Destinations"
                  : budget === "premium"
                    ? "Premium Destinations"
                    : "All Destinations"}{" "}
              (<span className="font-mono tabular-nums">{destinations.length}</span>)
            </h2>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-accent-link hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="explore-sort"
              className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-ink-muted"
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sort by</span>
            </label>
            <select
              id="explore-sort"
              value={sort}
              onChange={(e) => updateParam("sort", e.target.value, "newest")}
              className="min-h-9 w-full rounded-lg border border-control bg-input px-3 py-1.5 text-xs font-medium text-ink transition-colors duration-150 focus:border-accent focus:outline-none sm:w-auto"
            >
              <option value="newest">Newest First (Recently Added)</option>
              <option value="oldest">Oldest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-xl bg-subtle" />
            ))}
          </div>
        ) : destinations.length === 0 ? (
          <div className="rounded-xl border border-line bg-card p-12 text-center">
            <Compass className="mx-auto h-8 w-8 text-ink-muted" aria-hidden="true" />
            <h3 className="mt-3 text-base font-semibold text-ink">No matching destinations</h3>
            <p className="mt-1 text-sm text-ink-secondary">
              Try widening your budget range, meal option, or departure month.
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-4 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((dest) => {
              const photoUrl = resolveDestinationImage(dest);
              const planCount = dest.package_count ?? dest.agency_count;

              return (
                <Link
                  key={dest.id}
                  to={buildDestinationHref(dest.slug)}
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
        )}
      </section>
    </div>
  );
}
