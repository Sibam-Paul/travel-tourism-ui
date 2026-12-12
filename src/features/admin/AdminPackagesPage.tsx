import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Building2,
  Package,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import { FoodBadge } from "@/components/FoodBadge";
import type { Destination, FoodOption, ItineraryDay } from "@/types";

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
];

interface AdminAgencyRow {
  id: number;
  name: string;
  slug: string;
  rating: string;
  contact_email: string;
  phone: string;
  years_operating: number;
  destination_id: number;
  destination_name: string;
  login_email: string;
  is_active: boolean;
}

interface AdminPackageRow {
  id: number;
  agency: number;
  agency_name: string;
  destination: number;
  destination_name: string;
  title: string;
  days: number;
  nights: number;
  base_price_per_person: string;
  food_options: FoodOption;
  non_veg_surcharge_per_person: string;
  available_months: string[];
  inns_summary: string;
  is_active: boolean;
}

interface EditableDayRow {
  title: string;
  places: string;
  inn_name: string;
  meals: string;
}

function defaultItineraryRows(count = 5): EditableDayRow[] {
  return Array.from({ length: count }, (_, idx) => ({
    title: `Day ${idx + 1}: Sightseeing & Exploration`,
    places: "Local Landmarks, Scenic Viewpoint",
    inn_name: idx === count - 1 ? "Departure Transfer" : "Regional Heritage Inn",
    meals: idx === count - 1 ? "Breakfast Only" : "Breakfast & Dinner",
  }));
}

function generateStrongPassword(length = 14): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export function AdminPackagesPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"PACKAGES" | "AGENCIES">("PACKAGES");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Queries
  const { data: destinations = [] } = useQuery({
    queryKey: ["admin-destinations"],
    queryFn: async () => (await api.get<Destination[]>("/admin/destinations/")).data,
  });

  const {
    data: agencies = [],
    isLoading: agenciesLoading,
    isError: agenciesError,
  } = useQuery({
    queryKey: ["admin-agencies"],
    queryFn: async () => (await api.get<AdminAgencyRow[]>("/admin/agencies/")).data,
  });

  const {
    data: packages = [],
    isLoading: packagesLoading,
    isError: packagesError,
  } = useQuery({
    queryKey: ["admin-packages"],
    queryFn: async () => (await api.get<AdminPackageRow[]>("/admin/packages/")).data,
  });

  // Agency Form State
  const [agDestId, setAgDestId] = useState("");
  const [agName, setAgName] = useState("");
  const [agEmail, setAgEmail] = useState("");
  const [agPhone, setAgPhone] = useState("");
  const [agRating, setAgRating] = useState("4.6");
  const [agYears, setAgYears] = useState("5");
  const [agPassword, setAgPassword] = useState("");

  const createAgencyMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<AdminAgencyRow>("/admin/agencies/", {
        destination_id: Number(agDestId),
        name: agName.trim(),
        contact_email: agEmail.trim(),
        phone: agPhone.trim(),
        rating: agRating,
        years_operating: Number(agYears),
        password: agPassword,
      });
      return res.data;
    },
    onSuccess: (created) => {
      setFeedback({
        type: "ok",
        text: `Agency "${created.name}" onboarded. Login account created for ${created.login_email}.`,
      });
      setAgName("");
      setAgEmail("");
      setAgPhone("");
      setAgPassword("");
      queryClient.invalidateQueries({ queryKey: ["admin-agencies"] });
      queryClient.invalidateQueries({ queryKey: ["admin-destinations"] });
      queryClient.invalidateQueries({ queryKey: ["destinations"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => {
      setFeedback({ type: "err", text: extractApiError(err, "Could not create agency.") });
    },
  });

  // Package Form State
  const [pkgAgencyId, setPkgAgencyId] = useState("");
  const [pkgTitle, setPkgTitle] = useState("");
  const [pkgDays, setPkgDays] = useState(5);
  const [pkgNights, setPkgNights] = useState(4);
  const [pkgPrice, setPkgPrice] = useState("45000");
  const [pkgFood, setPkgFood] = useState<FoodOption>("BOTH");
  const [pkgNonVegExtra, setPkgNonVegExtra] = useState("1500");
  const [pkgInns, setPkgInns] = useState("");
  const [pkgHighlights, setPkgHighlights] = useState("");
  const [pkgMonths, setPkgMonths] = useState<string[]>([
    "November",
    "December",
    "January",
    "February",
  ]);
  const [itineraryRows, setItineraryRows] = useState<EditableDayRow[]>(() =>
    defaultItineraryRows(5)
  );

  const toggleMonth = (m: string) => {
    setPkgMonths((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const updateItineraryRow = (idx: number, field: keyof EditableDayRow, val: string) => {
    setItineraryRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const createPackageMutation = useMutation({
    mutationFn: async () => {
      const itinerary_days: ItineraryDay[] = itineraryRows.map((row, idx) => ({
        day: idx + 1,
        title: row.title.trim(),
        places_visited: row.places
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        inn_name: row.inn_name.trim(),
        meals: row.meals.trim() || "Breakfast & Dinner",
      }));

      const highlights = pkgHighlights
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await api.post<AdminPackageRow>("/admin/packages/", {
        agency: Number(pkgAgencyId),
        title: pkgTitle.trim(),
        days: Number(pkgDays),
        nights: Number(pkgNights),
        base_price_per_person: pkgPrice,
        food_options: pkgFood,
        non_veg_surcharge_per_person: pkgFood === "VEG" ? "0" : pkgNonVegExtra || "0",
        available_months: pkgMonths,
        inns_summary: pkgInns.trim(),
        highlights: highlights.length ? highlights : itinerary_days.slice(0, 3).map((d) => d.title),
        itinerary_days,
        is_active: true,
      });
      return res.data;
    },
    onSuccess: (created) => {
      setFeedback({
        type: "ok",
        text: `Published package "${created.title}" (${created.days}D/${created.nights}N) under ${created.agency_name}.`,
      });
      setPkgTitle("");
      setPkgInns("");
      setPkgHighlights("");
      setItineraryRows(defaultItineraryRows(5));
      queryClient.invalidateQueries({ queryKey: ["admin-packages"] });
      queryClient.invalidateQueries({ queryKey: ["destinations"] });
      queryClient.invalidateQueries({ queryKey: ["destination-packages"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => {
      setFeedback({ type: "err", text: extractApiError(err, "Could not create tour package.") });
    },
  });

  const togglePackageMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: number; is_active: boolean }) => {
      await api.patch(`/admin/packages/${id}/`, { is_active });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-packages"] });
      queryClient.invalidateQueries({ queryKey: ["destinations"] });
      queryClient.invalidateQueries({ queryKey: ["destination-packages"] });
    },
    onError: (err) => {
      setFeedback({
        type: "err",
        text: extractApiError(err, "Could not update package status."),
      });
    },
  });

  const handleAgencySubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    createAgencyMutation.mutate();
  };

  const handlePackageSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (pkgMonths.length === 0) {
      setFeedback({ type: "err", text: "Select at least one available departure month." });
      return;
    }
    createPackageMutation.mutate();
  };

  const inputClass =
    "mt-1 min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Agencies &amp; Tour Packages
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Onboard regional travel agencies and publish multi-day itineraries (minimum 5 days).
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Catalog sections"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              setActiveTab((prev) => (prev === "PACKAGES" ? "AGENCIES" : "PACKAGES"));
              setFeedback(null);
            }
          }}
          className="inline-flex self-start rounded-lg border border-line bg-well p-1 text-xs font-semibold sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "PACKAGES"}
            onClick={() => {
              setActiveTab("PACKAGES");
              setFeedback(null);
            }}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-3.5 py-1.5 transition-colors duration-150 ${
              activeTab === "PACKAGES"
                ? "bg-elevated text-ink shadow-xs ring-1 ring-line"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Packages (<span className="font-mono tabular-nums">{packages.length}</span>)
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "AGENCIES"}
            onClick={() => {
              setActiveTab("AGENCIES");
              setFeedback(null);
            }}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-3.5 py-1.5 transition-colors duration-150 ${
              activeTab === "AGENCIES"
                ? "bg-elevated text-ink shadow-xs ring-1 ring-line"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Agencies (<span className="font-mono tabular-nums">{agencies.length}</span>)
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === "err" ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: AGENCIES */}
      {activeTab === "AGENCIES" && (
        <div className="space-y-6">
          <form
            onSubmit={handleAgencySubmit}
            className="space-y-4 rounded-xl border border-line bg-card p-5 sm:p-6"
          >
            <div>
              <h2 className="text-lg font-semibold text-ink">Onboard New Travel Agency</h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Creates an agency login account so staff can sign in and manage their booked
                travelers.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="ag-destination"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Destination
                </label>
                <select
                  id="ag-destination"
                  required
                  value={agDestId}
                  onChange={(e) => setAgDestId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select destination</option>
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.state})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ag-name" className="block text-xs font-semibold text-ink-secondary">
                  Agency Name
                </label>
                <input
                  id="ag-name"
                  type="text"
                  required
                  value={agName}
                  onChange={(e) => setAgName(e.target.value)}
                  placeholder="e.g., Spiti Snow Leopard Expeditions"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="ag-email" className="block text-xs font-semibold text-ink-secondary">
                  Contact &amp; Login Email
                </label>
                <input
                  id="ag-email"
                  type="email"
                  required
                  value={agEmail}
                  onChange={(e) => setAgEmail(e.target.value)}
                  placeholder="desk@agency.in"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="ag-phone" className="block text-xs font-semibold text-ink-secondary">
                  Phone
                </label>
                <input
                  id="ag-phone"
                  type="tel"
                  required
                  value={agPhone}
                  onChange={(e) => setAgPhone(e.target.value)}
                  placeholder="+91-98101-99001"
                  className={inputClass}
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="ag-password"
                    className="block text-xs font-semibold text-ink-secondary"
                  >
                    Initial Login Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setAgPassword(generateStrongPassword())}
                    className="text-xs font-semibold text-accent-link hover:underline"
                  >
                    Generate
                  </button>
                </div>
                <input
                  id="ag-password"
                  type="text"
                  required
                  minLength={8}
                  value={agPassword}
                  onChange={(e) => setAgPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ag-rating"
                    className="block text-xs font-semibold text-ink-secondary"
                  >
                    Rating
                  </label>
                  <input
                    id="ag-rating"
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={agRating}
                    onChange={(e) => setAgRating(e.target.value)}
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ag-years"
                    className="block text-xs font-semibold text-ink-secondary"
                  >
                    Years
                  </label>
                  <input
                    id="ag-years"
                    type="number"
                    min="1"
                    max="100"
                    value={agYears}
                    onChange={(e) => setAgYears(e.target.value)}
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={createAgencyMutation.isPending}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>
                {createAgencyMutation.isPending ? "Creating..." : "Create Agency & Account"}
              </span>
            </button>
          </form>

          {/* Agency Directory */}
          <div className="overflow-hidden rounded-xl border border-line bg-card">
            {agenciesLoading ? (
              <div className="space-y-3 p-5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-lg bg-subtle" />
                ))}
              </div>
            ) : agenciesError ? (
              <div className="p-6 text-center text-sm text-red-800 dark:text-red-300">
                Could not load agencies directory.
              </div>
            ) : agencies.length === 0 ? (
              <div className="p-10 text-center text-sm text-ink-secondary">
                No agencies onboarded yet.
              </div>
            ) : (
              <>
                <div className="divide-y divide-line lg:hidden">
                  {agencies.map((ag) => (
                    <div key={ag.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">{ag.name}</p>
                          <p className="text-xs text-ink-secondary">{ag.destination_name}</p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-amber-900 dark:border-amber-700/60 dark:bg-[#2A2316] dark:text-amber-300">
                          <Star
                            className="h-3 w-3 fill-amber-500 text-amber-600 dark:text-amber-300"
                            aria-hidden="true"
                          />
                          {ag.rating}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                        <span className="break-all font-mono">{ag.login_email}</span>
                        <span className="font-mono tabular-nums text-ink-muted">{ag.phone}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-line bg-subtle text-xs font-semibold text-ink-secondary">
                      <tr>
                        <th className="px-4 py-3">Agency</th>
                        <th className="px-4 py-3">Destination</th>
                        <th className="px-4 py-3">Login Email</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Rating</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {agencies.map((ag) => (
                        <tr key={ag.id} className="transition-colors duration-150 hover:bg-subtle">
                          <td className="px-4 py-3 font-semibold text-ink">{ag.name}</td>
                          <td className="px-4 py-3 text-ink-secondary">{ag.destination_name}</td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                            {ag.login_email}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-secondary">
                            {ag.phone}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                              <Star
                                className="h-3.5 w-3.5 fill-amber-500 text-amber-600 dark:text-amber-300"
                                aria-hidden="true"
                              />
                              {ag.rating}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PACKAGES */}
      {activeTab === "PACKAGES" && (
        <div className="space-y-6">
          <form
            onSubmit={handlePackageSubmit}
            className="space-y-5 rounded-xl border border-line bg-card p-5 sm:p-6"
          >
            <h2 className="text-lg font-semibold text-ink">Publish New Tour Package</h2>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="pkg-agency"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Travel Agency
                </label>
                <select
                  id="pkg-agency"
                  required
                  value={pkgAgencyId}
                  onChange={(e) => setPkgAgencyId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select agency</option>
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.destination_name}: {ag.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor="pkg-title"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Package Title
                </label>
                <input
                  id="pkg-title"
                  type="text"
                  required
                  value={pkgTitle}
                  onChange={(e) => setPkgTitle(e.target.value)}
                  placeholder="e.g., Spiti Winter Expedition (7 Days)"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="pkg-days"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Days (Min 5)
                </label>
                <input
                  id="pkg-days"
                  type="number"
                  required
                  min={5}
                  max={21}
                  value={pkgDays}
                  onChange={(e) => setPkgDays(Number(e.target.value))}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="pkg-nights"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Nights (Min 4)
                </label>
                <input
                  id="pkg-nights"
                  type="number"
                  required
                  min={4}
                  max={22}
                  value={pkgNights}
                  onChange={(e) => setPkgNights(Number(e.target.value))}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="pkg-price"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Base Price / Person (₹)
                </label>
                <input
                  id="pkg-price"
                  type="number"
                  required
                  min={1000}
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="pkg-food" className="block text-xs font-semibold text-ink-secondary">
                  Food Options
                </label>
                <select
                  id="pkg-food"
                  value={pkgFood}
                  onChange={(e) => setPkgFood(e.target.value as FoodOption)}
                  className={inputClass}
                >
                  <option value="BOTH">Veg &amp; Non-Veg</option>
                  <option value="VEG">Pure Veg Only</option>
                  <option value="NON_VEG">Non-Veg Only</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pkg-nonveg-extra"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Non-Veg Surcharge / Person (₹)
                </label>
                <input
                  id="pkg-nonveg-extra"
                  type="number"
                  min={0}
                  disabled={pkgFood === "VEG"}
                  value={pkgFood === "VEG" ? "0" : pkgNonVegExtra}
                  onChange={(e) => setPkgNonVegExtra(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums disabled:bg-subtle disabled:text-ink-muted`}
                />
              </div>

              <div>
                <label htmlFor="pkg-inns" className="block text-xs font-semibold text-ink-secondary">
                  Inns / Hotels Summary
                </label>
                <input
                  id="pkg-inns"
                  type="text"
                  required
                  value={pkgInns}
                  onChange={(e) => setPkgInns(e.target.value)}
                  placeholder="Kaza Heritage Inn · Tabo Valley Lodge"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pkg-highlights"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Top Highlights (comma-separated)
              </label>
              <input
                id="pkg-highlights"
                type="text"
                value={pkgHighlights}
                onChange={(e) => setPkgHighlights(e.target.value)}
                placeholder="Key Monastery, Chandratal Lake, Langza Fossil Village"
                className={inputClass}
              />
            </div>

            {/* Available Months Multi-Toggle */}
            <div>
              <p
                id="pkg-months-label"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Operating Departure Months
              </p>
              <div
                role="group"
                aria-labelledby="pkg-months-label"
                className="mt-2 flex flex-wrap gap-1.5"
              >
                {ALL_MONTHS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={pkgMonths.includes(m)}
                    onClick={() => toggleMonth(m)}
                    className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                      pkgMonths.includes(m)
                        ? "bg-ink text-canvas"
                        : "border border-line bg-subtle text-ink-secondary hover:bg-well hover:text-ink"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic Day 1..N Itinerary Builder */}
            <div className="space-y-3 rounded-xl border border-line bg-subtle p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">
                  Day-by-Day Itinerary Builder (
                  <span className="font-mono tabular-nums">{itineraryRows.length}</span> Days)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setItineraryRows((prev) => [
                      ...prev,
                      {
                        title: `Day ${prev.length + 1}: Sightseeing`,
                        places: "Scenic Spot",
                        inn_name: "Local Boutique Inn",
                        meals: "Breakfast & Dinner",
                      },
                    ])
                  }
                  className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Day</span>
                </button>
              </div>

              <div className="space-y-3">
                {itineraryRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2.5 rounded-lg border border-line bg-card p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-3">
                      <label
                        htmlFor={`day-title-${idx}`}
                        className="block text-[11px] font-semibold text-ink-muted"
                      >
                        Day {idx + 1} Title
                      </label>
                      <input
                        id={`day-title-${idx}`}
                        type="text"
                        required
                        value={row.title}
                        onChange={(e) => updateItineraryRow(idx, "title", e.target.value)}
                        className="mt-0.5 min-h-9 w-full rounded-lg border border-control bg-input px-2.5 py-1.5 text-xs text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label
                        htmlFor={`day-places-${idx}`}
                        className="block text-[11px] font-semibold text-ink-muted"
                      >
                        Places Visited (comma-separated)
                      </label>
                      <input
                        id={`day-places-${idx}`}
                        type="text"
                        required
                        value={row.places}
                        onChange={(e) => updateItineraryRow(idx, "places", e.target.value)}
                        className="mt-0.5 min-h-9 w-full rounded-lg border border-control bg-input px-2.5 py-1.5 text-xs text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`day-inn-${idx}`}
                        className="block text-[11px] font-semibold text-ink-muted"
                      >
                        Inn / Stay
                      </label>
                      <input
                        id={`day-inn-${idx}`}
                        type="text"
                        required
                        value={row.inn_name}
                        onChange={(e) => updateItineraryRow(idx, "inn_name", e.target.value)}
                        className="mt-0.5 min-h-9 w-full rounded-lg border border-control bg-input px-2.5 py-1.5 text-xs text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`day-meals-${idx}`}
                        className="block text-[11px] font-semibold text-ink-muted"
                      >
                        Meals
                      </label>
                      <input
                        id={`day-meals-${idx}`}
                        type="text"
                        value={row.meals}
                        onChange={(e) => updateItineraryRow(idx, "meals", e.target.value)}
                        className="mt-0.5 min-h-9 w-full rounded-lg border border-control bg-input px-2.5 py-1.5 text-xs text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div className="flex items-end justify-end sm:col-span-1">
                      {itineraryRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setItineraryRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove day ${idx + 1}`}
                          title="Remove day"
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-red-50 hover:text-red-700 dark:hover:bg-[#2B1A19] dark:hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={createPackageMutation.isPending}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>
                {createPackageMutation.isPending ? "Publishing..." : "Publish Tour Package"}
              </span>
            </button>
          </form>

          {/* Packages List */}
          <div className="overflow-hidden rounded-xl border border-line bg-card">
            {packagesLoading ? (
              <div className="space-y-3 p-5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-lg bg-subtle" />
                ))}
              </div>
            ) : packagesError ? (
              <div className="p-6 text-center text-sm text-red-800 dark:text-red-300">
                Could not load packages directory.
              </div>
            ) : packages.length === 0 ? (
              <div className="p-10 text-center text-sm text-ink-secondary">
                No tour packages published yet.
              </div>
            ) : (
              <>
                <div className="divide-y divide-line lg:hidden">
                  {packages.map((p) => (
                    <div
                      key={p.id}
                      className={`space-y-3 p-4 ${p.is_active ? "" : "bg-subtle opacity-75"}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">{p.title}</p>
                          <p className="text-xs text-ink-secondary">
                            {p.destination_name} · {p.agency_name}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-ink">
                          {formatINR(p.base_price_per_person)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-line bg-subtle px-2 py-0.5 font-mono text-xs tabular-nums text-ink-secondary">
                            {p.days}D / {p.nights}N
                          </span>
                          <FoodBadge value={p.food_options} />
                        </div>

                        <button
                          type="button"
                          disabled={togglePackageMutation.isPending}
                          onClick={() =>
                            togglePackageMutation.mutate({ id: p.id, is_active: !p.is_active })
                          }
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-50"
                        >
                          {p.is_active ? (
                            <>
                              <Archive
                                className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300"
                                aria-hidden="true"
                              />
                              <span>Archive</span>
                            </>
                          ) : (
                            <>
                              <RotateCcw
                                className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300"
                                aria-hidden="true"
                              />
                              <span>Restore</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-line bg-subtle text-xs font-semibold text-ink-secondary">
                      <tr>
                        <th className="px-4 py-3">Package</th>
                        <th className="px-4 py-3">Destination &amp; Agency</th>
                        <th className="px-4 py-3">Duration</th>
                        <th className="px-4 py-3">Food</th>
                        <th className="px-4 py-3 text-right">Base Price</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {packages.map((p) => (
                        <tr
                          key={p.id}
                          className={
                            p.is_active
                              ? "transition-colors duration-150 hover:bg-subtle"
                              : "bg-subtle opacity-75"
                          }
                        >
                          <td className="px-4 py-3 font-semibold text-ink">{p.title}</td>
                          <td className="px-4 py-3 text-xs">
                            <p className="font-semibold text-ink">{p.destination_name}</p>
                            <p className="text-ink-secondary">{p.agency_name}</p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-ink-secondary">
                            {p.days}D / {p.nights}N
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <FoodBadge value={p.food_options} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums text-ink">
                            {formatINR(p.base_price_per_person)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={togglePackageMutation.isPending}
                              onClick={() =>
                                togglePackageMutation.mutate({ id: p.id, is_active: !p.is_active })
                              }
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-control bg-card px-3 py-1 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-50"
                            >
                              {p.is_active ? (
                                <>
                                  <Archive
                                    className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300"
                                    aria-hidden="true"
                                  />
                                  <span>Archive</span>
                                </>
                              ) : (
                                <>
                                  <RotateCcw
                                    className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300"
                                    aria-hidden="true"
                                  />
                                  <span>Restore</span>
                                </>
                              )}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
