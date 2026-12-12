import { useQuery } from "@tanstack/react-query";
import { Calendar, MapPin, Package } from "lucide-react";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import { FoodBadge } from "@/components/FoodBadge";
import type { TourPackage } from "@/types";

export function AgencyPlansSection() {
  const { data: plans = [], isLoading } = useQuery({
    queryKey: ["agency-my-packages"],
    queryFn: async () => {
      const res = await api.get<TourPackage[]>("/agency/packages/");
      return res.data;
    },
  });

  const operatingDestinations = Array.from(
    new Set(plans.filter((p) => p.is_active).map((p) => p.destination_name))
  );

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-card">
      <div className="flex flex-col justify-between gap-1 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-accent-link" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink">
            Your Published Tour Plans (
            <span className="font-mono tabular-nums">{plans.length}</span>)
          </h2>
        </div>
        <span className="text-xs text-ink-muted">
          {operatingDestinations.length > 0
            ? `Operating in: ${operatingDestinations.join(" · ")}`
            : "Synced live with storefront"}
        </span>
      </div>

      {isLoading ? (
        <div className="p-4">
          <div className="h-16 animate-pulse rounded-lg bg-subtle" />
        </div>
      ) : plans.length === 0 ? (
        <div className="p-6 text-center text-xs text-ink-muted">
          No tour plans assigned to your agency yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-2 md:divide-x md:divide-y-0">
          {plans.map((p) => (
            <div key={p.id} className="min-w-0 space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-link">
                    <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {p.destination_name}
                  </span>
                  <h3 className="mt-0.5 truncate text-sm font-semibold text-ink">{p.title}</h3>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    p.is_active
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300"
                      : "border border-line bg-subtle text-ink-muted"
                  }`}
                >
                  {p.is_active ? "LIVE" : "PAUSED"}
                </span>
              </div>

              {p.inns_summary && (
                <p className="line-clamp-1 text-xs text-ink-muted">Stays: {p.inns_summary}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-ink-secondary">
                    {p.days}D / {p.nights}N
                  </span>
                  <FoodBadge value={p.food_options} />
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                  {formatINR(p.base_price_per_person)} / person
                </span>
              </div>

              <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                {(p.available_months ?? []).map((m) => m.slice(0, 3)).join(", ")}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}