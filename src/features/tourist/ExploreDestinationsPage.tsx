import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, Calendar, MapPin, Search } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import { DestinationImage } from "@/components/DestinationImage";
import type { Destination } from "@/types";

export function ExploreDestinationsPage() {
  const [search, setSearch] = useState("");

  const {
    data: destinations = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["destinations"],
    queryFn: async () => {
      const res = await api.get<Destination[]>("/destinations/");
      return res.data;
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return destinations;
    return destinations.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q) ||
        d.tagline.toLowerCase().includes(q)
    );
  }, [destinations, search]);

  return (
    <div className="space-y-8">
      {/* Header & Search */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D95D39]">
            Curated India Marketplace
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Choose your next Indian destination
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Select a place to compare verified regional travel agencies, day-by-day itineraries,
            stays, and transparent per-person packages.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Kashmir, Goa, Kerala..."
            className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-xs focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {/* Loading Skeletons */}
      {isLoading && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs"
            >
              <div className="h-56 animate-pulse bg-stone-200" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-2/3 animate-pulse rounded bg-stone-200" />
                <div className="h-4 w-full animate-pulse rounded bg-stone-100" />
                <div className="h-8 w-1/2 animate-pulse rounded bg-stone-200" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-medium text-red-700">
            {extractApiError(error, "Could not load destinations.")}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty Search Result */}
      {!isLoading && !isError && filtered.length === 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-900">No destinations match "{search}"</p>
          <button
            type="button"
            onClick={() => setSearch("")}
            className="mt-3 text-sm font-semibold text-[#D95D39] hover:underline"
          >
            Clear search
          </button>
        </div>
      )}

      {/* Destination Photo Grid */}
      {!isLoading && !isError && filtered.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((dest) => (
            <Link
              key={dest.id}
              to={`/destinations/${dest.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-md"
            >
              <div className="relative">
                <DestinationImage
                  name={dest.name}
                  state={dest.state}
                  imageKey={dest.image_key}
                  imageUrl={dest.image_url}
                  className="aspect-[16/10] w-full"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                  <MapPin className="h-3 w-3 text-amber-300" />
                  {dest.state}
                </span>

                <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-900 shadow-xs backdrop-blur-xs">
                  <Building2 className="h-3 w-3 text-[#D95D39]" />
                  {dest.agency_count} {dest.agency_count === 1 ? "Agency" : "Agencies"}
                </span>

                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <h2 className="text-xl font-bold tracking-tight">{dest.name}</h2>
                  <p className="mt-0.5 line-clamp-1 text-xs text-stone-200">{dest.tagline}</p>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <span>Best time: {dest.best_season}</span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3.5">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Starting from
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      {dest.min_price ? formatINR(dest.min_price) : "Packages Soon"}
                      {dest.min_price && (
                        <span className="text-xs font-normal text-slate-500"> / person</span>
                      )}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition group-hover:bg-[#D95D39]">
                    Compare
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}