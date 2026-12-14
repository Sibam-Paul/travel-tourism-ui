// src/features/tourist/ChoosePlanEmptyState.tsx
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Compass, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { resolveDestinationImage } from "@/lib/destinationImages";
import { formatINR } from "@/lib/formatters";
import type { Destination } from "@/types";

interface ChoosePlanEmptyStateProps {
  cancelledCount: number;
  hasOtherActiveBookings: boolean;
  onViewCancelled?: () => void;
  onResetFilter?: () => void;
}

export function ChoosePlanEmptyState({
  cancelledCount,
  hasOtherActiveBookings,
  onViewCancelled,
  onResetFilter,
}: ChoosePlanEmptyStateProps) {
  const { data: destinations = [] } = useQuery({
    queryKey: ["destinations"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await api.get<Destination[]>("/destinations/");
      return res.data;
    },
  });

  const picks = destinations.filter((d) => d.is_active !== false).slice(0, 4);

  return (
    <section className="animate-sheet-fade space-y-5 rounded-2xl border border-line bg-card p-5 sm:p-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-accent-link">
            Start a new journey
          </p>
          <h2 className="font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
            Choose your next travel plan
          </h2>
          <p className="max-w-lg text-xs leading-relaxed text-ink-secondary sm:text-sm">
            Browse verified regional agencies, compare day-by-day itineraries, and lock seats with
            any custom Google Pay deposit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/explore"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover active:scale-[0.99] sm:min-h-10"
          >
            <Compass className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Choose plans</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </Link>

          {hasOtherActiveBookings && onResetFilter && (
            <button
              type="button"
              onClick={onResetFilter}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-control bg-card px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle sm:min-h-10"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>View active plans</span>
            </button>
          )}
        </div>
      </div>

      {picks.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {picks.map((dest) => (
            <Link
              key={dest.id}
              to={`/destinations/${dest.slug}`}
              className="group flex items-center gap-3 overflow-hidden rounded-xl border border-line bg-subtle/50 p-2.5 transition-colors duration-150 hover:border-accent/50 hover:bg-subtle active:scale-[0.99] sm:flex-col sm:items-stretch sm:p-0"
            >
              <img
                src={resolveDestinationImage(dest)}
                alt={dest.name}
                loading="lazy"
                className="h-16 w-20 shrink-0 rounded-lg bg-subtle object-cover sm:h-28 sm:w-full sm:rounded-none"
              />
              <div className="min-w-0 flex-1 sm:p-3">
                <p className="truncate text-sm font-medium text-ink group-hover:text-accent-link">
                  {dest.name}
                </p>
                <p className="truncate text-[11px] text-ink-muted">{dest.state}</p>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono tabular-nums text-ink-secondary">
                    {dest.min_price ? `From ${formatINR(dest.min_price)}` : "View plans"}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent-link"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {cancelledCount > 0 && onViewCancelled && (
        <div className="border-t border-line pt-3.5 text-xs text-ink-muted">
          You have{" "}
          <button
            type="button"
            onClick={onViewCancelled}
            className="font-medium text-ink underline decoration-line underline-offset-4 hover:text-accent-link"
          >
            {cancelledCount} cancelled {cancelledCount === 1 ? "trip" : "trips"}
          </button>{" "}
          in your archive.
        </div>
      )}
    </section>
  );
}
