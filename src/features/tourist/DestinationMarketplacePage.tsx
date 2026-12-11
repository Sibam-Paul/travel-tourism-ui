import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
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

  const { data, isLoading, isError, error } = useQuery({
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
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to all destinations
      </Link>

      {/* Hero Destination Banner */}
      {destination && (
        <div className="relative overflow-hidden rounded-3xl border border-stone-200 bg-slate-900 text-white shadow-sm">
          <DestinationImage
            name={destination.name}
            state={destination.state}
            imageKey={destination.image_key}
            imageUrl={destination.image_url}
            className="h-56 w-full sm:h-64"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />

          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-200">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur-xs">
                <MapPin className="h-3.5 w-3.5" />
                {destination.state}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur-xs">
                <Calendar className="h-3.5 w-3.5" />
                Best season: {destination.best_season}
              </span>
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {destination.name} Travel Agencies
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-stone-200">{destination.tagline}</p>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#D95D39]" />
            Filter Agencies &amp; Packages
          </div>
          <span className="text-xs font-medium text-slate-500">
            Showing <strong className="text-slate-900">{packages.length}</strong>{" "}
            {packages.length === 1 ? "agency package" : "agency packages"}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600">Travel Month</label>
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              {MONTHS.map((m) => (
                <option key={m || "all"} value={m}>
                  {m || "All Active Months"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Food Preference</label>
            <select
              value={food}
              onChange={(e) => setFood(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="">Any Meal Option</option>
              <option value="VEG">Veg Available</option>
              <option value="NON_VEG">Non-Veg Available</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Minimum Duration</label>
            <select
              value={minDays}
              onChange={(e) => setMinDays(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="5">5+ Days (All)</option>
              <option value="6">6+ Days</option>
              <option value="7">7+ Days</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Sort By</label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating_desc">Agency Rating: High to Low</option>
              <option value="days_desc">Longest Duration</option>
            </select>
          </div>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl border border-stone-200 bg-white" />
          ))}
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {extractApiError(error, "Could not load packages for this destination.")}
        </div>
      )}

      {/* Empty Filter State */}
      {!isLoading && !isError && packages.length === 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            No agencies match your selected filters
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try switching Travel Month to "All Active Months" or lowering the minimum duration.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-[#D95D39]"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Agency Package Cards */}
      {!isLoading && !isError && packages.length > 0 && (
        <div className="space-y-4">
          {packages.map((pkg) => {
            const detailUrl = month
              ? `/packages/${pkg.id}?month=${encodeURIComponent(month)}`
              : `/packages/${pkg.id}`;

            return (
              <div
                key={pkg.id}
                className="flex flex-col justify-between gap-6 rounded-2xl border border-stone-200 bg-white p-6 shadow-xs transition hover:border-stone-300 hover:shadow-md lg:flex-row"
              >
                {/* Left Details */}
                <div className="flex-1 space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
                      {pkg.agency.name}
                    </span>
                    {pkg.agency.rating && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {pkg.agency.rating}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                      {pkg.days} Days / {pkg.nights} Nights
                    </span>
                    <FoodBadge value={pkg.food_options} />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{pkg.title}</h2>
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-600">
                      <BedDouble className="mt-0.5 h-4 w-4 shrink-0 text-[#D95D39]" />
                      <span>
                        <strong className="font-semibold text-slate-800">Stays / Inns:</strong>{" "}
                        {pkg.inns_summary}
                      </span>
                    </p>
                  </div>

                  {/* Sightseeing Highlights */}
                  {pkg.highlights.length > 0 && (
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {pkg.highlights.map((spot, idx) => (
                        <div key={idx} className="flex items-start gap-1.5 text-xs text-slate-600">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>{spot}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Operating Months */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Departures:
                    </span>
                    {pkg.available_months.map((m) => (
                      <span
                        key={m}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          m === month
                            ? "bg-[#D95D39]/15 font-semibold text-[#D95D39]"
                            : "bg-stone-100 text-slate-600"
                        }`}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Right Pricing & CTA Column */}
                <div className="flex flex-col justify-between border-t border-stone-100 pt-4 lg:w-64 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Base Package Rate
                    </p>
                    <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                      {formatINR(pkg.base_price_per_person)}
                    </p>
                    <p className="text-xs text-slate-500">per person (+ 5% GST)</p>
                    {parseFloat(pkg.non_veg_surcharge_per_person) > 0 && (
                      <p className="mt-1.5 text-xs text-amber-700">
                        Non-Veg meal option: +{formatINR(pkg.non_veg_surcharge_per_person)}/person
                      </p>
                    )}
                  </div>

                  <Link
                    to={detailUrl}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#c24e2c]"
                  >
                    Itinerary &amp; Book
                    <ArrowRight className="h-4 w-4" />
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