// src/features/agency/AgencyPlansSection.tsx
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pause, Pencil, Play, Plus } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import { FoodBadge } from "@/components/FoodBadge";
import { AgencyPlanDrawer } from "@/features/agency/AgencyPlanDrawer";
import type { TourPackage } from "@/types";

export function AgencyPlansSection() {
  const queryClient = useQueryClient();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingPlan, setEditingPlan] = useState<TourPackage | null>(null);
  const [toggleError, setToggleError] = useState("");
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ["agency-my-packages"],
    queryFn: async () => {
      const res = await api.get<TourPackage[]>("/agency/packages/");
      return res.data;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (planId: number) => {
      setTogglingId(planId);
      const res = await api.patch<TourPackage>(`/agency/packages/${planId}/toggle/`, {});
      return res.data;
    },
    onSuccess: () => {
      setToggleError("");
      setTogglingId(null);
      queryClient.invalidateQueries({ queryKey: ["agency-my-packages"] });
      queryClient.invalidateQueries({ queryKey: ["agency-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["destinations"] });
      queryClient.invalidateQueries({ queryKey: ["destination-packages"] });
      queryClient.invalidateQueries({ queryKey: ["packages"] });
    },
    onError: (err) => {
      setTogglingId(null);
      setToggleError(extractApiError(err, "Could not change plan status."));
    },
  });

  const operatingDestinations = Array.from(
    new Set(plans.filter((p) => p.is_active).map((p) => p.destination_name))
  );

  const openCreate = () => {
    setToggleError("");
    setEditingPlan(null);
    setDrawerMode("create");
    setDrawerOpen(true);
  };

  const openEdit = (plan: TourPackage) => {
    setToggleError("");
    setEditingPlan(plan);
    setDrawerMode("edit");
    setDrawerOpen(true);
  };

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-line bg-card">
        <div className="flex flex-col justify-between gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-xl font-normal tracking-tight text-ink">
                Published Tour Plans
              </h2>
              <span className="font-mono text-xs tabular-nums text-ink-muted">
                {plans.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              {operatingDestinations.length > 0
                ? `Operating in: ${operatingDestinations.join(" · ")}`
                : "Publish a tour plan to appear on the storefront"}
            </p>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Publish new plan</span>
          </button>
        </div>

        {toggleError && (
          <div
            role="alert"
            className="border-b border-red-700/20 bg-red-50/80 px-5 py-3 text-xs text-red-800 dark:border-red-400/20 dark:bg-[#291B1A] dark:text-red-300 sm:px-6"
          >
            {toggleError}
          </div>
        )}

        {isLoading ? (
          <div className="p-5">
            <div className="h-20 rounded-xl border border-line bg-subtle" />
          </div>
        ) : plans.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-ink-secondary">
              No tour plans published by this agency yet.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-control bg-card px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Publish your first plan</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-px bg-line md:grid-cols-2">
            {plans.map((p) => {
              const isBusy = toggleMutation.isPending && togglingId === p.id;
              return (
                <div key={p.id} className="flex min-w-0 flex-col justify-between gap-3 bg-card p-5">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-accent-link">
                          {p.destination_name}
                        </p>
                        <h3 className="mt-0.5 truncate text-sm font-medium text-ink">
                          {p.title}
                        </h3>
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
                      <p className="line-clamp-1 text-xs text-ink-muted">
                        Stays: {p.inns_summary}
                      </p>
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

                  {/* Quiet Action Footer */}
                  <div className="flex items-center justify-between border-t border-line pt-3 text-xs">
                    <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                      {(p.bookings_count ?? 0) > 0
                        ? `${p.bookings_count} ${p.bookings_count === 1 ? "booking" : "bookings"}`
                        : "No bookings yet"}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink transition-colors duration-150 hover:border-control hover:bg-subtle"
                      >
                        <Pencil className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => toggleMutation.mutate(p.id)}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:border-control hover:bg-subtle hover:text-ink disabled:opacity-50"
                      >
                        {p.is_active ? (
                          <>
                            <Pause className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                            <span>{isBusy ? "Pausing..." : "Pause"}</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                            <span>{isBusy ? "Resuming..." : "Resume"}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            {plans.length > 1 && plans.length % 2 === 1 && (
              <div className="hidden bg-card md:block" aria-hidden="true" />
            )}
          </div>
        )}
      </section>

      <AgencyPlanDrawer
        open={drawerOpen}
        mode={drawerMode}
        initialPlan={editingPlan}
        existingPlans={plans}
        onClose={() => setDrawerOpen(false)}
      />
    </>
  );
}
