// src/features/agency/AgencyPlanDrawer.tsx
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Upload, X } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { Portal } from "@/components/Portal";
import type {
  AgencyDestinationOption,
  FoodOption,
  ItineraryDay,
  TourPackage,
} from "@/types";

const ALL_MONTHS = [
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
] as const;

const EMPTY_DESTINATIONS: AgencyDestinationOption[] = [];

interface AgencyPlanDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  initialPlan: TourPackage | null;
  existingPlans: TourPackage[];
  onClose: () => void;
}

interface EditableDayRow {
  title: string;
  places_text: string;
  inn_name: string;
  meals: string;
}

function makeDefaultDays(count: number, seed?: ItineraryDay[]): EditableDayRow[] {
  const rows: EditableDayRow[] = [];
  for (let i = 0; i < count; i += 1) {
    const existing = seed?.[i];
    rows.push({
      title:
        existing?.title ||
        (i === 0
          ? "Arrival & local orientation"
          : i === count - 1
            ? "Departure & return transfer"
            : `Day ${i + 1} exploration`),
      places_text: existing?.places_visited?.join(", ") || "",
      inn_name: existing?.inn_name || "",
      meals: existing?.meals || "Breakfast & Dinner",
    });
  }
  return rows;
}

export function AgencyPlanDrawer({
  open,
  mode,
  initialPlan,
  existingPlans,
  onClose,
}: AgencyPlanDrawerProps) {
  if (!open) return null;

  const drawerKey = `${mode}-${initialPlan?.id ?? "new"}`;
  return (
    <AgencyPlanDrawerContent
      key={drawerKey}
      mode={mode}
      initialPlan={initialPlan}
      existingPlans={existingPlans}
      onClose={onClose}
    />
  );
}

function AgencyPlanDrawerContent({
  mode,
  initialPlan,
  existingPlans,
  onClose,
}: Omit<AgencyPlanDrawerProps, "open">) {
  const queryClient = useQueryClient();
  const isEdit = mode === "edit" && Boolean(initialPlan);
  const initialSafeDays = isEdit
    ? Math.max(5, Math.min(30, initialPlan?.days || 5))
    : 5;

  const [destinationId, setDestinationId] = useState<string>(() =>
    isEdit && initialPlan?.destination_id ? String(initialPlan.destination_id) : ""
  );
  const [title, setTitle] = useState(() => (isEdit ? initialPlan?.title || "" : ""));
  const [days, setDays] = useState(initialSafeDays);
  const [basePrice, setBasePrice] = useState(() =>
    isEdit ? String(initialPlan?.base_price_per_person || "") : ""
  );
  const [foodOptions, setFoodOptions] = useState<FoodOption>(() =>
    isEdit ? initialPlan?.food_options || "BOTH" : "BOTH"
  );
  const [nonVegSurcharge, setNonVegSurcharge] = useState(() =>
    isEdit ? String(initialPlan?.non_veg_surcharge_per_person || "0") : "1500"
  );
  const [availableMonths, setAvailableMonths] = useState<string[]>(() =>
    isEdit ? initialPlan?.available_months || [] : []
  );
  const [innsSummary, setInnsSummary] = useState(() =>
    isEdit ? initialPlan?.inns_summary || "" : ""
  );
  const [highlightsText, setHighlightsText] = useState(() =>
    isEdit ? (initialPlan?.highlights || []).join("\n") : ""
  );
  const [imageUrl, setImageUrl] = useState(() =>
    isEdit ? initialPlan?.image_url || "" : ""
  );
  const [itineraryRows, setItineraryRows] = useState<EditableDayRow[]>(() =>
    makeDefaultDays(initialSafeDays, isEdit ? initialPlan?.itinerary_days : undefined)
  );
  const [formError, setFormError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  const { data: destinations = EMPTY_DESTINATIONS, isLoading: loadingDestinations } = useQuery({
    queryKey: ["agency-approved-destinations"],
    queryFn: async () => {
      const res = await api.get<AgencyDestinationOption[]>("/agency/destinations/");
      return res.data;
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const resolvedDestinationId =
    destinationId ||
    (!isEdit
      ? String(existingPlans[0]?.destination_id ?? destinations[0]?.id ?? "")
      : "");

  const isDestinationLocked =
    isEdit && (initialPlan?.bookings_count ?? 0) > 0;

  // Map occupied months -> blocking plan title for the selected destination
  const occupiedMonthsMap = useMemo(() => {
    const map = new Map<string, string>();
    const targetDestId = Number(resolvedDestinationId);
    if (!targetDestId) return map;

    for (const plan of existingPlans) {
      if (!plan.is_active) continue;
      if (isEdit && initialPlan && plan.id === initialPlan.id) continue;
      if (plan.destination_id !== targetDestId) continue;
      for (const m of plan.available_months || []) {
        map.set(m, plan.title);
      }
    }
    return map;
  }, [resolvedDestinationId, existingPlans, isEdit, initialPlan]);

  // Drop selected months that become occupied when switching destination
  const handleDestinationChange = (nextDestId: string) => {
    setDestinationId(nextDestId);
    const nextDestNum = Number(nextDestId);
    const blocked = new Set<string>();
    for (const plan of existingPlans) {
      if (!plan.is_active) continue;
      if (isEdit && initialPlan && plan.id === initialPlan.id) continue;
      if (plan.destination_id === nextDestNum) {
        (plan.available_months || []).forEach((m) => blocked.add(m));
      }
    }
    setAvailableMonths((prev) => prev.filter((m) => !blocked.has(m)));
  };

  const handleDaysChange = (nextDays: number) => {
    const clamped = Math.max(5, Math.min(30, nextDays));
    setDays(clamped);
    setItineraryRows((prev) => {
      if (clamped === prev.length) return prev;
      if (clamped < prev.length) return prev.slice(0, clamped);
      const added: EditableDayRow[] = [];
      for (let i = prev.length; i < clamped; i += 1) {
        added.push({
          title: i === clamped - 1 ? "Departure & return transfer" : `Day ${i + 1} exploration`,
          places_text: "",
          inn_name: prev[prev.length - 1]?.inn_name || "",
          meals: "Breakfast & Dinner",
        });
      }
      return [...prev, ...added];
    });
  };

  const toggleMonth = (monthName: string) => {
    if (occupiedMonthsMap.has(monthName)) return;
    setAvailableMonths((prev) =>
      prev.includes(monthName)
        ? prev.filter((m) => m !== monthName)
        : [...prev, monthName]
    );
  };

  const updateDayRow = (
    idx: number,
    field: keyof EditableDayRow,
    value: string
  ) => {
    setItineraryRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleImageFileChange = async (file: File | null) => {
    if (!file) return;
    setUploadingImage(true);
    setFormError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post<{ url?: string; image_url?: string }>(
        "/agency/upload-image/",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      const uploaded = res.data.url || res.data.image_url || "";
      if (uploaded) setImageUrl(uploaded);
    } catch (err) {
      setFormError(extractApiError(err, "Image upload failed. You can also paste an HTTPS image URL."));
    } finally {
      setUploadingImage(false);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        destination_id: Number(resolvedDestinationId),
        title: title.trim(),
        days,
        nights: days - 1,
        base_price_per_person: basePrice.trim(),
        food_options: foodOptions,
        non_veg_surcharge_per_person: foodOptions === "VEG" ? "0" : nonVegSurcharge.trim() || "0",
        available_months: availableMonths,
        inns_summary: innsSummary.trim(),
        highlights: highlightsText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        image_url: imageUrl.trim(),
        itinerary_days: itineraryRows.map((row, idx) => ({
          day: idx + 1,
          title: row.title.trim() || `Day ${idx + 1}`,
          places_visited: row.places_text
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean),
          inn_name: row.inn_name.trim(),
          meals: row.meals.trim(),
        })),
      };

      if (isEdit && initialPlan) {
        const res = await api.patch<TourPackage>(
          `/agency/packages/${initialPlan.id}/`,
          payload
        );
        return res.data;
      }
      const res = await api.post<TourPackage>("/agency/packages/", payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agency-my-packages"] });
      queryClient.invalidateQueries({ queryKey: ["agency-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["destinations"] });
      queryClient.invalidateQueries({ queryKey: ["destination-packages"] });
      queryClient.invalidateQueries({ queryKey: ["packages"] });
      onClose();
    },
    onError: (err) => {
      setFormError(extractApiError(err, "Could not save tour plan."));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!resolvedDestinationId) {
      setFormError("Select a destination for this tour plan.");
      return;
    }
    if (!title.trim()) {
      setFormError("Enter a clear plan title.");
      return;
    }
    if (!basePrice.trim() || Number(basePrice) <= 0) {
      setFormError("Enter a valid per-person INR rate.");
      return;
    }
    if (availableMonths.length === 0) {
      setFormError("Select at least one operating departure month.");
      return;
    }
    if (!innsSummary.trim()) {
      setFormError("Provide a stays / inns summary.");
      return;
    }

    saveMutation.mutate();
  };

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex justify-end bg-black/50"
        onClick={onClose}
      >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="agency-plan-drawer-title"
        className="flex h-full max-h-[100dvh] w-full max-w-2xl flex-col border-l border-line bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-accent-link">
              {isEdit ? "Edit tour plan" : "Publish new tour plan"}
            </p>
            <h3
              id="agency-plan-drawer-title"
              className="mt-0.5 truncate font-display text-2xl font-normal text-ink"
            >
              {isEdit ? initialPlan?.title || "Update plan" : "Add to BharatYatra catalog"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plan editor"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-red-700/25 bg-red-50/80 px-4 py-3 text-xs text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
              >
                {formError}
              </div>
            )}

            {/* Core Identity */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="plan-dest" className="block text-xs font-medium text-ink-secondary">
                  Destination
                </label>
                <select
                  id="plan-dest"
                  value={resolvedDestinationId}
                  disabled={isDestinationLocked || loadingDestinations}
                  onChange={(e) => handleDestinationChange(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none disabled:opacity-60"
                >
                  <option value="">
                    {loadingDestinations ? "Loading approved places..." : "Select destination"}
                  </option>
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.state})
                    </option>
                  ))}
                </select>
                {isDestinationLocked && (
                  <p className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                    <Lock className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                    Locked because bookings exist on this plan.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="plan-title" className="block text-xs font-medium text-ink-secondary">
                  Plan title
                </label>
                <input
                  id="plan-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Pahalgam Meadows & Betaab Valley Circuit"
                  maxLength={200}
                  className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {/* Duration & Pricing */}
            <div className="grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
              <div className="space-y-1.5">
                <label htmlFor="plan-days" className="block text-xs font-medium text-ink-secondary">
                  Days (min 5)
                </label>
                <input
                  id="plan-days"
                  type="number"
                  min={5}
                  max={30}
                  value={days}
                  onChange={(e) => handleDaysChange(Number(e.target.value) || 5)}
                  className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 font-mono text-sm tabular-nums text-ink focus:border-accent focus:outline-none"
                />
                <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                  Auto: {days}D / {days - 1}N
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="plan-price" className="block text-xs font-medium text-ink-secondary">
                  Rate / person (₹)
                </label>
                <input
                  id="plan-price"
                  type="number"
                  min={1000}
                  step="100"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  placeholder="32500"
                  className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 font-mono text-sm tabular-nums text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="plan-food" className="block text-xs font-medium text-ink-secondary">
                  Meal option
                </label>
                <select
                  id="plan-food"
                  value={foodOptions}
                  onChange={(e) => setFoodOptions(e.target.value as FoodOption)}
                  className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="BOTH">Veg &amp; Non-Veg</option>
                  <option value="VEG">Pure Veg</option>
                  <option value="NON_VEG">Non-Veg</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="plan-surcharge" className="block text-xs font-medium text-ink-secondary">
                  Non-veg add-on (₹)
                </label>
                <input
                  id="plan-surcharge"
                  type="number"
                  min={0}
                  step="100"
                  disabled={foodOptions === "VEG"}
                  value={foodOptions === "VEG" ? "0" : nonVegSurcharge}
                  onChange={(e) => setNonVegSurcharge(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 font-mono text-sm tabular-nums text-ink focus:border-accent focus:outline-none disabled:opacity-50"
                />
              </div>
            </div>

            {/* Operating Months with Occupied-Month Guard */}
            <div className="space-y-2.5 border-t border-line pt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-ink-secondary">
                  Operating departure months
                </span>
                <span className="text-[11px] text-ink-muted">
                  Struck months belong to another live plan in this destination
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {ALL_MONTHS.map((m) => {
                  const blockingTitle = occupiedMonthsMap.get(m);
                  const isOccupied = Boolean(blockingTitle);
                  const isSelected = availableMonths.includes(m);

                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={isOccupied}
                      title={isOccupied ? `Occupied by "${blockingTitle}"` : m}
                      onClick={() => toggleMonth(m)}
                      className={`min-h-9 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
                        isOccupied
                          ? "cursor-not-allowed border-line bg-subtle/60 text-ink-muted line-through opacity-60"
                          : isSelected
                            ? "border-accent bg-accent text-accent-ink"
                            : "border-line bg-input text-ink-secondary hover:border-control hover:text-ink"
                      }`}
                    >
                      {m.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stays, Highlights & Cover Image */}
            <div className="space-y-4 border-t border-line pt-5">
              <div className="space-y-1.5">
                <label htmlFor="plan-inns" className="block text-xs font-medium text-ink-secondary">
                  Stays / Inns summary
                </label>
                <input
                  id="plan-inns"
                  type="text"
                  value={innsSummary}
                  onChange={(e) => setInnsSummary(e.target.value)}
                  placeholder="e.g., Dal Lake Cedar Houseboat · Pineview Alpine Lodge"
                  maxLength={500}
                  className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="plan-highlights" className="block text-xs font-medium text-ink-secondary">
                  Key highlights (one per line)
                </label>
                <textarea
                  id="plan-highlights"
                  rows={3}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder={"Sunrise shikara glide\nPrivate SUV mountain transfers\nGuided heritage walk"}
                  className="w-full rounded-lg border border-line bg-input px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="plan-image-url" className="block text-xs font-medium text-ink-secondary">
                  Cover photo URL (optional — defaults to destination photo)
                </label>
                <div className="flex gap-2">
                  <input
                    id="plan-image-url"
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="min-h-10 flex-1 rounded-lg border border-line bg-input px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                  <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-control bg-card px-3 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle">
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>{uploadingImage ? "Uploading..." : "Upload"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingImage}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        e.target.value = "";
                        void handleImageFileChange(file);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Day-by-Day Itinerary Ledger */}
            <div className="space-y-3 border-t border-line pt-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-ink-secondary">
                  Day-by-day itinerary
                </span>
                <span className="font-mono text-xs tabular-nums text-ink-muted">
                  {days} days · {days - 1} nights
                </span>
              </div>

              <div className="divide-y divide-line border-t border-line">
                {itineraryRows.map((row, idx) => (
                  <div key={idx} className="space-y-2.5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-medium tabular-nums text-accent-link">
                        Day {String(idx + 1).padStart(2, "0")}
                      </span>
                      <input
                        type="text"
                        value={row.title}
                        onChange={(e) => updateDayRow(idx, "title", e.target.value)}
                        placeholder={`Day ${idx + 1} headline`}
                        className="min-h-9 flex-1 rounded-lg border border-line bg-input px-3 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={row.places_text}
                        onChange={(e) => updateDayRow(idx, "places_text", e.target.value)}
                        placeholder="Places (comma separated)"
                        className="min-h-9 rounded-lg border border-line bg-input px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.inn_name}
                        onChange={(e) => updateDayRow(idx, "inn_name", e.target.value)}
                        placeholder="Overnight stay / inn"
                        className="min-h-9 rounded-lg border border-line bg-input px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.meals}
                        onChange={(e) => updateDayRow(idx, "meals", e.target.value)}
                        placeholder="Meals included"
                        className="min-h-9 rounded-lg border border-line bg-input px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-line bg-card px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-control bg-card px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending || uploadingImage}
              className="min-h-10 rounded-lg bg-accent px-5 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50"
            >
              {saveMutation.isPending
                ? "Saving..."
                : isEdit
                  ? "Save changes"
                  : "Publish tour plan"}
            </button>
          </div>
        </form>
      </div>
    </div>
    </Portal>
  );
}
