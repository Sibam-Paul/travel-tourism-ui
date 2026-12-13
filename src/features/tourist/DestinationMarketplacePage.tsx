// src/features/tourist/DestinationMarketplacePage.tsx
import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Clock,
  MapPin,
  Star,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { resolveDestinationImage } from "@/lib/destinationImages";
import { formatINR } from "@/lib/formatters";
import { FoodBadge } from "@/components/FoodBadge";
import type { AgencySummary, Destination, TourPackage } from "@/types";

interface DestinationPackagesResponse {
  destination: Destination;
  packages: TourPackage[];
}

interface AgencyGroup {
  agency: AgencySummary;
  plans: TourPackage[];
  lowestPrice: number;
}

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

function formatTimelineRange(months: string[]): string {
  if (!months.length) return "Flexible dates";
  const short = months.map((m) => m.slice(0, 3));
  if (short.length <= 4) return short.join(", ");
  return `${short[0]} – ${short[short.length - 1]} (${short.length} mos)`;
}

export function DestinationMarketplacePage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const [month, setMonth] = useState(() => searchParams.get("month") || "");
  const [food, setFood] = useState(() => searchParams.get("food") || "");
  const [budget, setBudget] = useState(() => searchParams.get("budget") || "");
  const [minDays, setMinDays] = useState("5");
  const [sort, setSort] = useState("price_asc");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["destination-packages", slug, month, food, budget, minDays, sort],
    enabled: Boolean(slug),
    queryFn: async () => {
      const params: Record<string, string> = { sort };
      if (month) params.month = month;
      if (food) params.food = food;
      if (budget) params.budget = budget;
      if (minDays && minDays !== "5") params.min_days = minDays;
      const res = await api.get<DestinationPackagesResponse>(
        `/destinations/${slug}/packages/`,
        { params }
      );
      return res.data;
    },
  });

  const destination = data?.destination;
  const packages = useMemo(() => data?.packages ?? [], [data?.packages]);

  // Group plans by agency so tourists compare operators and their seasonal timelines cleanly
  const agencyGroups = useMemo<AgencyGroup[]>(() => {
    const map = new Map<number, AgencyGroup>();
    for (const pkg of packages) {
      const price = parseFloat(pkg.base_price_per_person) || 0;
      const existing = map.get(pkg.agency.id);
      if (existing) {
        existing.plans.push(pkg);
        if (price < existing.lowestPrice) existing.lowestPrice = price;
      } else {
        map.set(pkg.agency.id, {
          agency: pkg.agency,
          plans: [pkg],
          lowestPrice: price,
        });
      }
    }
    return Array.from(map.values());
  }, [packages]);

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-56 animate-pulse rounded-xl bg-subtle" />
        <div className="h-14 animate-pulse rounded-xl bg-subtle" />
        <div className="space-y-4">
          <div className="h-64 animate-pulse rounded-xl bg-subtle" />
          <div className="h-64 animate-pulse rounded-xl bg-subtle" />
        </div>
      </div>
    );
  }

  if (isError || !destination) {
    return (
      <div className="space-y-4">
        <Link
          to="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-link hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All Destinations
        </Link>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
        >
          {extractApiError(error, "Could not load destination agencies.")}
        </div>
      </div>
    );
  }

  const heroImage = resolveDestinationImage(destination);
  const hasFilters = Boolean(month || food || budget || minDays !== "5");

  return (
    <div className="space-y-6">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-link hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Explore Destinations
      </Link>

      {/* Destination Visual Hero Banner */}
      <section className="overflow-hidden rounded-xl border border-line bg-card">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-subtle lg:col-span-5 lg:aspect-auto lg:min-h-[260px]">
            <img
              src={heroImage}
              alt={`${destination.name}, ${destination.state}`}
              className="h-full w-full object-cover"
            />
            <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {destination.state}
            </span>
          </div>

          <div className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-7">
            <div>
              <p className="text-xs font-medium text-ink-muted">
                Best travel window: <span className="text-ink-secondary">{destination.best_season}</span>
              </p>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {destination.name}
              </h1>
              {destination.tagline && (
                <p className="mt-1.5 text-sm font-medium text-ink-secondary">
                  {destination.tagline}
                </p>
              )}
              {destination.description && (
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {destination.description}
                </p>
              )}
            </div>

            <div className="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4">
              <div>
                <p className="text-xs text-ink-muted">Agencies Operating</p>
                <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                  {agencyGroups.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Seasonal Plans</p>
                <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                  {packages.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Starting Per Person</p>
                <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-accent-link">
                  {formatINR(destination.min_price)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Agency & Plan Filter Bar */}
      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-line bg-card p-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          aria-label="Filter by travel month"
          className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
        >
          <option value="">All Departure Months</option>
          {MONTHS.map((m) => (
            <option key={m} value={m}>
              Month: {m}
            </option>
          ))}
        </select>

        <select
          value={food}
          onChange={(e) => setFood(e.target.value)}
          aria-label="Filter by meal option"
          className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
        >
          <option value="">All Meal Types</option>
          <option value="VEG">Pure Veg</option>
          <option value="NON_VEG">Non-Veg</option>
          <option value="BOTH">Veg &amp; Non-Veg (Both)</option>
        </select>

        <select
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          aria-label="Filter by per-person budget"
          className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
        >
          <option value="">Any Budget</option>
          <option value="affordable">Under ₹30,000</option>
          <option value="mid">₹30,000 – ₹45,000</option>
          <option value="premium">Above ₹45,000</option>
        </select>

        <select
          value={minDays}
          onChange={(e) => setMinDays(e.target.value)}
          aria-label="Minimum duration"
          className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
        >
          <option value="5">5+ Days (All)</option>
          <option value="6">6+ Days</option>
          <option value="7">7+ Days</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort agency plans"
          className="min-h-10 rounded-lg border border-control bg-input px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
        >
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="rating_desc">Agency Rating: High to Low</option>
          <option value="days_asc">Duration: Shortest First</option>
          <option value="days_desc">Duration: Longest First</option>
        </select>
      </div>

      {/* Agency-First Comparison Layout */}
      {agencyGroups.length === 0 ? (
        <div className="rounded-xl border border-line bg-card p-10 text-center">
          <p className="text-sm font-semibold text-ink">
            No agency itineraries match these filters for {destination.name}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setMonth("");
                setFood("");
                setBudget("");
                setMinDays("5");
              }}
              className="mt-3 inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-4 text-xs font-semibold text-ink hover:bg-subtle"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {agencyGroups.map(({ agency, plans }) => (
            <article
              key={agency.id}
              className="overflow-hidden rounded-xl border border-line bg-card"
            >
              {/* Agency Operator Header Strip */}
              <div className="flex flex-col justify-between gap-3 border-b border-line bg-subtle px-5 py-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-card text-accent-link">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-ink">{agency.name}</h2>
                      {agency.rating && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-amber-900 dark:border-amber-700/60 dark:bg-[#2A2316] dark:text-amber-300">
                          <Star
                            className="h-3 w-3 fill-amber-500 text-amber-600 dark:text-amber-300"
                            aria-hidden="true"
                          />
                          {agency.rating}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {agency.years_operating
                        ? `${agency.years_operating} years operating`
                        : "Verified partner"}
                      {" · "}
                      <span className="font-mono text-ink-muted">{agency.phone}</span>
                    </p>
                  </div>
                </div>

                <span className="inline-flex w-fit items-center rounded-full border border-line bg-card px-3 py-1 font-mono text-xs font-medium tabular-nums text-ink-secondary">
                  {plans.length}{" "}
                  {plans.length === 1 ? "seasonal itinerary" : "seasonal timelines"}
                </span>
              </div>

              {/* Operator's Distinct Plans (Horizontal rows on desktop, stacked on mobile) */}
              <div className="divide-y divide-line">
                {plans.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:items-center"
                  >
                    {/* Plan Overview, Timeline, Stays & Highlights */}
                    <div className="space-y-3 lg:col-span-8">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-subtle px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-ink">
                          <Clock className="h-3.5 w-3.5 text-accent-link" aria-hidden="true" />
                          {pkg.days}D / {pkg.nights}N
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-subtle px-2.5 py-1 text-xs font-medium text-ink-secondary">
                          <Calendar className="h-3.5 w-3.5 text-accent-link" aria-hidden="true" />
                          {formatTimelineRange(pkg.available_months)}
                        </span>
                        <FoodBadge value={pkg.food_options} />
                      </div>

                      <div>
                        <h3 className="text-lg font-semibold text-ink">{pkg.title}</h3>
                        {pkg.inns_summary && (
                          <p className="mt-1 text-xs text-ink-secondary">
                            <span className="font-semibold text-ink">Stays:</span>{" "}
                            {pkg.inns_summary}
                          </p>
                        )}
                      </div>

                      {pkg.highlights.length > 0 && (
                        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {pkg.highlights.slice(0, 4).map((item, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs leading-relaxed text-ink-secondary"
                            >
                              <Check
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300"
                                aria-hidden="true"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* Exact Month Pills */}
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {pkg.available_months.map((m) => (
                          <span
                            key={m}
                            className="rounded border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-muted"
                          >
                            {m.slice(0, 3)}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Right Column: Pricing + Book CTA */}
                    <div className="flex flex-row items-center justify-between gap-4 border-t border-line pt-4 lg:col-span-4 lg:flex-col lg:items-end lg:justify-center lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                      <div className="lg:text-right">
                        <p className="text-xs text-ink-muted">Per person</p>
                        <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-ink">
                          {formatINR(pkg.base_price_per_person)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-muted">
                          + 5% GST
                          {pkg.food_options !== "VEG" &&
                          Number(pkg.non_veg_surcharge_per_person) > 0
                            ? ` · +${formatINR(pkg.non_veg_surcharge_per_person)} non-veg`
                            : ""}
                        </p>
                      </div>

                      <Link
                        to={`/packages/${pkg.id}`}
                        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover lg:w-full"
                      >
                        <span>View Itinerary &amp; Book</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}