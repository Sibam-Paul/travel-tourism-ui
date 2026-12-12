import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2, Calendar, MapPin, Search } from "lucide-react";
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
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Indian Destinations
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Select a destination to compare regional agencies, multi-day itineraries, stays, and
            per-person INR rates.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <label htmlFor="destination-search" className="sr-only">
            Search destinations
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="destination-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Kashmir, Goa, Kerala..."
            className="min-h-11 w-full rounded-lg border border-control bg-input py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none sm:min-h-10"
          />
        </div>
      </div>

      {isLoading && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="overflow-hidden rounded-xl border border-line bg-card">
              <div className="aspect-[16/10] w-full animate-pulse bg-subtle" />
              <div className="space-y-3 p-4 sm:p-5">
                <div className="h-5 w-2/3 animate-pulse rounded bg-subtle" />
                <div className="h-4 w-full animate-pulse rounded bg-subtle" />
                <div className="h-8 w-1/2 animate-pulse rounded bg-subtle" />
              </div>
            </div>
          ))}
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-700/60 dark:bg-[#2B1A19]"
        >
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {extractApiError(error, "Could not load destinations.")}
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

      {!isLoading && !isError && filtered.length === 0 && (
        <div className="rounded-xl border border-line bg-card p-8 text-center sm:p-12">
          <p className="text-base font-semibold text-ink">
            {search.trim()
              ? `No destinations match "${search.trim()}".`
              : "No active destinations are available yet."}
          </p>
          {search.trim() && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
            >
              Clear Search
            </button>
          )}
        </div>
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((dest, idx) => (
            <Link
              key={dest.id}
              to={`/destinations/${dest.slug}`}
              className="group flex flex-col overflow-hidden rounded-xl border border-line bg-card transition-colors duration-150 hover:border-control"
            >
              <div className="relative">
                <DestinationImage
                  name={dest.name}
                  state={dest.state}
                  imageKey={dest.image_key}
                  imageUrl={dest.image_url}
                  priority={idx === 0}
                  className="aspect-[16/10] w-full"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/15"
                  aria-hidden="true"
                />

                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#141311]/90 px-2.5 py-1 text-xs font-medium text-[#F4F1EA]">
                  <MapPin className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>{dest.state}</span>
                </span>

                <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-ink">
                  <Building2
                    className="h-3 w-3 shrink-0 text-accent-link"
                    aria-hidden="true"
                  />
                  <span>
                    {dest.agency_count} {dest.agency_count === 1 ? "Agency" : "Agencies"}
                  </span>
                </span>

                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{dest.name}</h2>
                  <p className="mt-0.5 line-clamp-1 text-xs text-stone-200">{dest.tagline}</p>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                  <span>Best time: {dest.best_season}</span>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink-muted">Starting from</p>
                    <p className="font-mono text-lg font-semibold tabular-nums text-ink">
                      {dest.min_price ? formatINR(dest.min_price) : "Packages Soon"}
                      {dest.min_price && (
                        <span className="font-sans text-xs font-normal text-ink-secondary">
                          {" "}
                          / person
                        </span>
                      )}
                    </p>
                  </div>

                  <span className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-canvas transition-colors duration-150 group-hover:bg-accent group-hover:text-accent-ink">
                    Compare Agencies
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
