import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BedDouble,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import { DestinationImage } from "@/components/DestinationImage";
import { FoodBadge } from "@/components/FoodBadge";
import type { Destination, TourPackage } from "@/types";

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

interface DestinationPackagesResponse {
  destination: Destination;
  packages: TourPackage[];
}

export function DestinationMarketplacePage() {
  const { slug = "" } = useParams<{ slug: string }>();

  const [month, setMonth] = useState("December");
  const [food, setFood] = useState("");
  const [minDays, setMinDays] = useState("5");
  const [sort, setSort] = useState("price_asc");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["destination-packages", slug, month, food, minDays, sort],
    enabled: Boolean(slug),
    queryFn: async () => {
      const params: Record<string, string> = { sort };
      if (month) params.month = month;
      if (food) params.food = food;
      if (minDays) params.min_days = minDays;
      const res = await api.get<DestinationPackagesResponse>(
        `/destinations/${slug}/packages/`,
        { params }
      );
      return res.data;
    },
  });

  const destination = data?.destination;
  const packages = data?.packages ?? [];

  const resetFilters = () => {
    setMonth("");
    setFood("");
    setMinDays("5");
    setSort("price_asc");
  };

  return (
    <div className="space-y-6">
      <Link
        to="/explore"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to all destinations</span>
      </Link>

      {/* Hero Destination Banner */}
      {destination && (
        <div className="relative overflow-hidden rounded-xl border border-line bg-[#141311] text-white">
          <DestinationImage
            name={destination.name}
            state={destination.state}
            imageKey={destination.image_key}
            imageUrl={destination.image_url}
            priority
            className="h-56 w-full sm:h-64"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/20"
            aria-hidden="true"
          />

          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#F4F1EA]">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#141311]/90 px-3 py-1">
                <MapPin className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                {destination.state}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#141311]/90 px-3 py-1">
                <Calendar className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                Best season: {destination.best_season}
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {destination.name} Travel Agencies
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-stone-200">{destination.tagline}</p>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-xl border border-line bg-card p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <SlidersHorizontal className="h-4 w-4 text-accent-link" aria-hidden="true" />
            <span>Filter Agencies &amp; Packages</span>
          </h2>
          <span className="font-mono text-xs tabular-nums text-ink-secondary">
            Showing <strong className="font-semibold text-ink">{packages.length}</strong>{" "}
            {packages.length === 1 ? "package" : "packages"}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-month"
              className="block text-xs font-semibold text-ink-secondary"
            >
              Travel Month
            </label>
            <select
              id="filter-month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
            >
              {MONTHS.map((m) => (
                <option key={m || "all"} value={m}>
                  {m || "All Active Months"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-food"
              className="block text-xs font-semibold text-ink-secondary"
            >
              Food Preference
            </label>
            <select
              id="filter-food"
              value={food}
              onChange={(e) => setFood(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
            >
              <option value="">Any Meal Option</option>
              <option value="VEG">Veg Available</option>
              <option value="NON_VEG">Non-Veg Available</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-min-days"
              className="block text-xs font-semibold text-ink-secondary"
            >
              Minimum Duration
            </label>
            <select
              id="filter-min-days"
              value={minDays}
              onChange={(e) => setMinDays(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
            >
              <option value="5">5+ Days (All)</option>
              <option value="6">6+ Days</option>
              <option value="7">7+ Days</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-sort"
              className="block text-xs font-semibold text-ink-secondary"
            >
              Sort By
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
            >
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating_desc">Agency Rating: High to Low</option>
              <option value="days_desc">Longest Duration</option>
            </select>
          </div>
        </div>
      </div>

      {isLoading && (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl border border-line bg-card" />
          ))}
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-700/60 dark:bg-[#2B1A19]"
        >
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {extractApiError(error, "Could not load packages for this destination.")}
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

      {!isLoading && !isError && packages.length === 0 && (
        <div className="rounded-xl border border-line bg-card p-8 text-center sm:p-12">
          <p className="text-base font-semibold text-ink">
            No agencies match your selected filters
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            Try switching Travel Month to &ldquo;All Active Months&rdquo; or lowering the minimum
            duration.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            Reset Filters
          </button>
        </div>
      )}

      {!isLoading && !isError && packages.length > 0 && (
        <div className="space-y-4">
          {packages.map((pkg) => {
            const detailUrl = month
              ? `/packages/${pkg.id}?month=${encodeURIComponent(month)}`
              : `/packages/${pkg.id}`;

            return (
              <div
                key={pkg.id}
                className="flex flex-col justify-between gap-5 rounded-xl border border-line bg-card p-5 transition-colors duration-150 hover:border-control sm:p-6 lg:flex-row"
              >
                <div className="min-w-0 flex-1 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-ink px-2.5 py-1 text-xs font-semibold text-canvas">
                      {pkg.agency.name}
                    </span>
                    {pkg.agency.rating && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-amber-900 dark:border-amber-700/60 dark:bg-[#2A2316] dark:text-amber-300">
                        <Star
                          className="h-3.5 w-3.5 fill-amber-500 text-amber-600 dark:text-amber-300"
                          aria-hidden="true"
                        />
                        {pkg.agency.rating}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-md border border-line bg-subtle px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-ink-secondary">
                      <Clock className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                      {pkg.days}D / {pkg.nights}N
                    </span>
                    <FoodBadge value={pkg.food_options} />
                  </div>

                  <div>
                    <h2 className="text-lg font-semibold text-ink sm:text-xl">{pkg.title}</h2>
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-secondary">
                      <BedDouble
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent-link"
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="font-semibold text-ink">Stays &amp; Inns:</strong>{" "}
                        {pkg.inns_summary}
                      </span>
                    </p>
                  </div>

                  {pkg.highlights.length > 0 && (
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {pkg.highlights.map((spot, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-1.5 text-xs text-ink-secondary"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300"
                            aria-hidden="true"
                          />
                          <span>{spot}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs font-medium text-ink-muted">Departures:</span>
                    {pkg.available_months.map((m) => (
                      <span
                        key={m}
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                          m === month
                            ? "border border-accent/40 bg-accent/15 font-semibold text-accent-link"
                            : "bg-subtle text-ink-secondary"
                        }`}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col justify-between border-t border-line pt-4 lg:w-64 lg:shrink-0 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                  <div>
                    <p className="text-xs font-medium text-ink-muted">Base package rate</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-ink sm:text-3xl">
                      {formatINR(pkg.base_price_per_person)}
                    </p>
                    <p className="text-xs text-ink-muted">per person (+ 5% GST)</p>
                    {parseFloat(pkg.non_veg_surcharge_per_person) > 0 && (
                      <p className="mt-2 font-mono text-xs tabular-nums text-amber-800 dark:text-amber-300">
                        Non-Veg option: +{formatINR(pkg.non_veg_surcharge_per_person)}/person
                      </p>
                    )}
                  </div>

                  <Link
                    to={detailUrl}
                    className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
                  >
                    View Itinerary &amp; Book
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
