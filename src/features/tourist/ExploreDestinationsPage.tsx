// src/features/tourist/ExploreDestinationsPage.tsx
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Compass, Search } from "lucide-react";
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

  const sectionHeading =
    budget === "affordable"
      ? "Affordable destinations"
      : budget === "mid"
        ? "Mid-range destinations"
        : budget === "premium"
          ? "Premium destinations"
          : "All destinations";

  return (
    <div className="animate-editorial-enter space-y-10">
      {/* Editorial Header & Discovery Filter Strip */}
      <header className="space-y-6">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            Explore Destinations
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
            Compare regional agencies, departure windows, overnight stays, and per-person INR plans
            across India.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-5">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => updateParam("search", e.target.value)}
              aria-label="Search destinations"
              placeholder="Search destination or state"
              className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              value={budget}
              onChange={(e) => updateParam("budget", e.target.value)}
              aria-label="Filter destinations by per-person budget"
              className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-sm text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
            >
              <option value="">Any budget</option>
              <option value="affordable">Under ₹30,000</option>
              <option value="mid">₹30,000 – ₹45,000</option>
              <option value="premium">Above ₹45,000</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={food}
              onChange={(e) => updateParam("food", e.target.value)}
              aria-label="Filter destinations by meal preference"
              className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-sm text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
            >
              <option value="">All meals</option>
              <option value="VEG">Pure Veg</option>
              <option value="NON_VEG">Non-Veg</option>
              <option value="BOTH">Veg &amp; Non-Veg</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={month}
              onChange={(e) => updateParam("month", e.target.value)}
              aria-label="Filter destinations by departure month"
              className="min-h-11 w-full rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-sm text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
            >
              <option value="">Any month</option>
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-700/25 bg-red-50/80 p-4 text-sm text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
        >
          {extractApiError(error, "Could not load destinations.")}
        </div>
      )}

      {/* Editorial Affordable Spotlight (unfiltered default view) */}
      {!hasFilters && affordableDestinations.length > 0 && (
        <section className="space-y-4 border-b border-line pb-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-normal tracking-tight text-ink">
                Affordable Escapes · Under ₹30,000
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Lowest per-person multi-day trips across verified agencies
              </p>
            </div>

            <button
              type="button"
              onClick={applyAffordableView}
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-accent-link hover:underline"
            >
              <span>View all {affordableDestinations.length}</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {affordableDestinations.slice(0, 3).map((dest, idx) => {
              const photoUrl = resolveDestinationImage(dest);
              const planCount = dest.package_count ?? dest.agency_count;
              const isLeadTablet = idx === 0;

              return (
                <Link
                  key={`affordable-${dest.id}`}
                  to={buildDestinationHref(dest.slug, "affordable")}
                  className={`group flex flex-col overflow-hidden rounded-xl border border-line bg-card transition-[background-color,border-color] duration-150 hover:border-control hover:bg-elevated ${
                    isLeadTablet ? "md:col-span-2 md:flex-row lg:col-span-1 lg:flex-col" : ""
                  }`}
                >
                  <div
                    className={`relative aspect-[16/9] w-full overflow-hidden bg-subtle ${
                      isLeadTablet ? "md:w-1/2 md:shrink-0 md:aspect-[16/10] lg:w-full lg:aspect-[16/9]" : ""
                    }`}
                  >
                    <img
                      src={photoUrl}
                      alt={`${dest.name}, ${dest.state}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#141311]/75 via-[#141311]/25 to-transparent"
                      aria-hidden="true"
                    />
                    <span className="absolute bottom-2.5 left-3.5 text-xs font-medium text-[#EFE9DE]">
                      {dest.state}
                    </span>
                  </div>

                  <div className="flex flex-1 items-center justify-between gap-4 p-4">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-xl font-normal text-ink transition-colors duration-150 group-hover:text-accent-link">
                        {dest.name}
                      </h3>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                        {dest.agency_count} {dest.agency_count === 1 ? "agency" : "agencies"} ·{" "}
                        {planCount} {planCount === 1 ? "plan" : "plans"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs text-ink-muted">From</p>
                      <p className="font-mono text-base font-medium tabular-nums text-accent-link">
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

      {/* Main Destinations Grid + Sort Header */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="font-display text-2xl font-normal tracking-tight text-ink">
              {sectionHeading}
            </h2>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {destinations.length} {destinations.length === 1 ? "region" : "regions"}
            </span>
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

          <div className="flex items-center gap-2.5">
            <label htmlFor="explore-sort" className="shrink-0 text-xs text-ink-muted">
              Sort
            </label>
            <select
              id="explore-sort"
              value={sort}
              onChange={(e) => updateParam("sort", e.target.value, "newest")}
              className="min-h-10 w-full rounded-lg border border-line bg-input py-1.5 pl-3 pr-9 text-xs font-medium text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none sm:min-h-9 sm:w-auto"
            >
              <option value="newest">Recently added</option>
              <option value="oldest">Oldest first</option>
              <option value="price_asc">Price: Low to high</option>
              <option value="price_desc">Price: High to low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-80 rounded-xl border border-line bg-subtle" />
            ))}
          </div>
        ) : destinations.length === 0 ? (
          <div className="rounded-xl border border-line bg-card p-12 text-center">
            <Compass
              className="mx-auto h-7 w-7 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <h3 className="mt-3 font-display text-xl font-normal text-ink">
              No matching destinations
            </h3>
            <p className="mt-1 text-sm text-ink-secondary">
              Adjust budget tier, meal option, or departure month.
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-4 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((dest) => {
              const photoUrl = resolveDestinationImage(dest);
              const planCount = dest.package_count ?? dest.agency_count;

              return (
                <Link
                  key={dest.id}
                  to={buildDestinationHref(dest.slug)}
                  className="group flex flex-col overflow-hidden rounded-xl border border-line bg-card transition-[background-color,border-color] duration-150 hover:border-control hover:bg-elevated"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-subtle">
                    <img
                      src={photoUrl}
                      alt={`${dest.name}, ${dest.state}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#141311]/75 via-[#141311]/25 to-transparent"
                      aria-hidden="true"
                    />
                    <span className="absolute bottom-3 left-4 text-xs font-medium text-[#EFE9DE]">
                      {dest.state}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-display text-xl font-normal tracking-tight text-ink transition-colors duration-150 group-hover:text-accent-link">
                          {dest.name}
                        </h3>
                        <ArrowRight
                          className="h-4 w-4 shrink-0 text-ink-muted transition-colors duration-150 group-hover:text-accent-link"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                        {dest.tagline || dest.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-end justify-between border-t border-line pt-3.5">
                      <div className="space-y-0.5 text-xs text-ink-muted">
                        <p className="font-mono tabular-nums text-ink-secondary">
                          {dest.agency_count}{" "}
                          {dest.agency_count === 1 ? "agency" : "agencies"} · {planCount}{" "}
                          {planCount === 1 ? "plan" : "plans"}
                        </p>
                        <p>Best: {dest.best_season}</p>
                      </div>

                      <div className="text-right">
                        <p className="text-xs text-ink-muted">From</p>
                        <p className="font-mono text-base font-medium tabular-nums text-accent-link">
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
