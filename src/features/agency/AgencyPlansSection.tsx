import { useQuery } from "@tanstack/react-query";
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
    <section className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className="flex flex-col justify-between gap-1 border-b border-line px-5 py-4 sm:flex-row sm:items-baseline sm:px-6">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-xl font-normal tracking-tight text-ink">
            Published Tour Plans
          </h2>
          <span className="font-mono text-xs tabular-nums text-ink-muted">{plans.length}</span>
        </div>
        <span className="text-xs text-ink-muted">
          {operatingDestinations.length > 0
            ? `Operating in: ${operatingDestinations.join(" · ")}`
            : "Synced with storefront"}
        </span>
      </div>

      {isLoading ? (
        <div className="p-5">
          <div className="h-20 rounded-xl border border-line bg-subtle" />
        </div>
      ) : plans.length === 0 ? (
        <div className="p-8 text-center text-xs text-ink-muted">
          No tour plans assigned to this agency yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-px bg-line md:grid-cols-2">
          {plans.map((p) => (
            <div key={p.id} className="min-w-0 space-y-2.5 bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-accent-link">{p.destination_name}</p>
                  <h3 className="mt-0.5 truncate text-sm font-medium text-ink">{p.title}</h3>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${
                    p.is_active
                      ? "border border-emerald-700/20 bg-emerald-50/75 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300"
                      : "border border-line bg-subtle text-ink-muted"
                  }`}
                >
                  {p.is_active ? "Live" : "Paused"}
                </span>
              </div>

              {p.inns_summary && (
                <p className="line-clamp-1 text-xs text-ink-muted">Stays: {p.inns_summary}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono tabular-nums text-ink-secondary">
                    {p.days}D / {p.nights}N
                  </span>
                  <FoodBadge value={p.food_options} />
                </div>
                <span className="font-mono text-sm font-medium tabular-nums text-ink">
                  {formatINR(p.base_price_per_person)} / person
                </span>
              </div>

              <p className="font-mono text-xs tabular-nums text-ink-muted">
                {(p.available_months ?? []).map((m) => m.slice(0, 3)).join(", ")}
              </p>
            </div>
          ))}
          {plans.length > 1 && plans.length % 2 === 1 && (
            <div className="hidden bg-card md:block" aria-hidden="true" />
          )}
        </div>
      )}
    </section>
  );
}
