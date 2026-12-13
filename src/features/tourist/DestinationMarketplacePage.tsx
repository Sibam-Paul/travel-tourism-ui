// src/features/tourist/DestinationMarketplacePage.tsx
import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Star } from "lucide-react";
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
  if (months.length === 1) return months[0];

  const short = months.map((m) => m.slice(0, 3));
  const indices = months
    .map((m) => MONTHS.findIndex((cal) => cal.toLowerCase() === m.toLowerCase()))
    .filter((idx) => idx !== -1);

  if (indices.length === months.length && indices.length >= 2) {
    let contiguousSteps = 0;
    for (let i = 1; i < indices.length; i++) {
      if ((indices[i - 1] + 1) % 12 === indices[i]) {
        contiguousSteps += 1;
      }
    }
    if (contiguousSteps === indices.length - 1) {
      return `${short[0]} – ${short[short.length - 1]} (${months.length} mos)`;
    }
  }

  return short.join(", ");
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
      <div className="space-y-6">
        <div className="h-64 rounded-2xl border border-line bg-subtle" />
        <div className="h-12 rounded-xl border border-line bg-subtle" />
        <div className="space-y-4">
          <div className="h-64 rounded-2xl border border-line bg-subtle" />
          <div className="h-64 rounded-2xl border border-line bg-subtle" />
        </div>
      </div>
    );
  }

  if (isError || !destination) {
    return (
      <div className="space-y-4">
        <Link
          to="/explore"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-accent-link hover:underline"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Explore destinations</span>
        </Link>
        <div
          role="alert"
          className="rounded-xl border border-red-700/25 bg-red-50/80 p-4 text-sm text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
        >
          {extractApiError(error, "Could not load destination agencies.")}
        </div>
      </div>
    );
  }

  const heroImage = resolveDestinationImage(destination);
  const hasFilters = Boolean(month || food || budget || minDays !== "5");

  return (
    <div className="animate-editorial-enter space-y-8">
      <Link
        to="/explore"
        className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        <span>All destinations</span>
      </Link>

      {/* Editorial Destination Plate */}
      <section className="overflow-hidden rounded-2xl border border-line bg-card">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-subtle lg:col-span-5 lg:aspect-auto lg:min-h-72">
            <img
              src={heroImage}
              alt={`${destination.name}, ${destination.state}`}
              className="h-full w-full object-cover"
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#141311]/75 via-[#141311]/20 to-transparent"
              aria-hidden="true"
            />
            <span className="absolute bottom-3.5 left-5 text-xs font-medium text-[#EFE9DE]">
              {destination.state}
            </span>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div>
              <p className="text-xs text-ink-muted">
                Best travel window: {destination.best_season}
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
                {destination.name}
              </h1>
              {destination.tagline && (
                <p className="mt-2 text-sm font-medium text-ink-secondary">
                  {destination.tagline}
                </p>
              )}
              {destination.description && (
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {destination.description}
                </p>
              )}
            </div>

            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-5">
              <div>
                <p className="text-xs text-ink-muted">Agencies</p>
                <p className="mt-1 font-mono text-xl font-medium tabular-nums text-ink">
                  {agencyGroups.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Seasonal plans</p>
                <p className="mt-1 font-mono text-xl font-medium tabular-nums text-ink">
                  {packages.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Starting rate</p>
                <p className="mt-1 font-mono text-xl font-medium tabular-nums text-accent-link">
                  {formatINR(destination.min_price)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          aria-label="Filter by travel month"
          className="min-h-11 rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-xs text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
        >
          <option value="">All months</option>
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
          className="min-h-11 rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-xs text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
        >
          <option value="">All meal types</option>
          <option value="VEG">Pure Veg</option>
          <option value="NON_VEG">Non-Veg</option>
          <option value="BOTH">Veg &amp; Non-Veg</option>
        </select>

        <select
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          aria-label="Filter by per-person budget"
          className="min-h-11 rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-xs text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
        >
          <option value="">Any budget</option>
          <option value="affordable">Under ₹30,000</option>
          <option value="mid">₹30,000 – ₹45,000</option>
          <option value="premium">Above ₹45,000</option>
        </select>

        <select
          value={minDays}
          onChange={(e) => setMinDays(e.target.value)}
          aria-label="Minimum duration"
          className="min-h-11 rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-xs text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none lg:min-h-10"
        >
          <option value="5">5+ Days</option>
          <option value="6">6+ Days</option>
          <option value="7">7+ Days</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort agency plans"
          className="min-h-11 rounded-lg border border-line bg-input py-2 pl-3 pr-9 text-xs text-ink transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none sm:col-span-2 lg:col-span-1 lg:min-h-10"
        >
          <option value="price_asc">Price: Low to high</option>
          <option value="price_desc">Price: High to low</option>
          <option value="rating_desc">Rating: High to low</option>
          <option value="days_asc">Duration: Shortest first</option>
          <option value="days_desc">Duration: Longest first</option>
        </select>
      </div>

      {/* Agency Comparison Dossiers */}
      {agencyGroups.length === 0 ? (
        <div className="rounded-2xl border border-line bg-card p-10 text-center">
          <p className="font-display text-xl font-normal text-ink">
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
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-4 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {agencyGroups.map(({ agency, plans }) => (
            <article
              key={agency.id}
              className="overflow-hidden rounded-2xl border border-line bg-card"
            >
              {/* Operator Header */}
              <div className="flex flex-col justify-between gap-2 border-b border-line bg-subtle/60 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h2 className="text-base font-medium text-ink">{agency.name}</h2>
                    {agency.rating && (
                      <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-ink-secondary">
                        <Star
                          className="h-3.5 w-3.5 fill-amber-500 text-amber-600 dark:fill-amber-400 dark:text-amber-300"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        {agency.rating}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {agency.years_operating
                      ? `${agency.years_operating} years operating`
                      : "Verified partner"}
                    {" · "}
                    <span className="font-mono tabular-nums">{agency.phone}</span>
                  </p>
                </div>

                <span className="font-mono text-xs tabular-nums text-ink-secondary">
                  {plans.length}{" "}
                  {plans.length === 1 ? "seasonal plan" : "seasonal timelines"}
                </span>
              </div>

              {/* Operator Seasonal Itineraries */}
              <div className="divide-y divide-line">
                {plans.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-12 lg:items-center"
                  >
                    <div className="space-y-3 lg:col-span-8">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
                        <span className="font-mono font-medium tabular-nums text-ink">
                          {pkg.days}D / {pkg.nights}N
                        </span>
                        <span className="text-ink-muted" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono font-medium tabular-nums text-ink-secondary">
                          {formatTimelineRange(pkg.available_months)}
                        </span>
                        <FoodBadge value={pkg.food_options} />
                      </div>

                      <div>
                        <h3 className="font-display text-xl font-normal tracking-tight text-ink sm:text-2xl">
                          {pkg.title}
                        </h3>
                        {pkg.inns_summary && (
                          <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                            <span className="font-medium text-ink">Stays:</span> {pkg.inns_summary}
                          </p>
                        )}
                      </div>

                      {pkg.highlights.length > 0 && (
                        <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 pt-0.5 sm:grid-cols-2">
                          {pkg.highlights.slice(0, 4).map((item, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs leading-relaxed text-ink-secondary"
                            >
                              <span
                                className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ink-muted"
                                aria-hidden="true"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Price & CTA Block */}
                    <div className="flex flex-row items-center justify-between gap-4 border-t border-line pt-4 lg:col-span-4 lg:flex-col lg:items-end lg:justify-center lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                      <div className="lg:text-right">
                        <p className="text-xs text-ink-muted">Per person</p>
                        <p className="mt-0.5 font-mono text-2xl font-medium tabular-nums text-ink">
                          {formatINR(pkg.base_price_per_person)}
                        </p>
                        <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                          + 5% GST
                          {pkg.food_options !== "VEG" &&
                          Number(pkg.non_veg_surcharge_per_person) > 0
                            ? ` · +${formatINR(pkg.non_veg_surcharge_per_person)} non-veg`
                            : ""}
                        </p>
                      </div>

                      <Link
                        to={
                          month
                            ? `/packages/${pkg.id}?month=${encodeURIComponent(month)}`
                            : `/packages/${pkg.id}`
                        }
                        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover lg:min-h-10 lg:w-full"
                      >
                        <span>View itinerary &amp; book</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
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
