import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Building2,
  Package,
  Plus,
  RotateCcw,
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

export function AdminPackagesPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"PACKAGES" | "AGENCIES">("PACKAGES");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Queries
  const { data: destinations = [] } = useQuery({
    queryKey: ["admin-destinations"],
    queryFn: async () => (await api.get<Destination[]>("/admin/destinations/")).data,
  });

  const { data: agencies = [] } = useQuery({
    queryKey: ["admin-agencies"],
    queryFn: async () => (await api.get<AdminAgencyRow[]>("/admin/agencies/")).data,
  });

  const { data: packages = [] } = useQuery({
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
  const [agPassword, setAgPassword] = useState("Agency@Demo2026!");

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
        text: `Agency "${created.name}" onboarded! Login account created for ${created.login_email}.`,
      });
      setAgName("");
      setAgEmail("");
      setAgPhone("");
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
        text: `Published package "${created.title}" (${created.days}D/${created.nights}N) under ${created.agency_name}!`,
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D95D39]">Admin CMS</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Agencies &amp; Tour Packages
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Onboard new regional travel agencies and publish multi-day itineraries (min 5 days).
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-stone-200/80 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setActiveTab("PACKAGES");
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
              activeTab === "PACKAGES" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Packages ({packages.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("AGENCIES");
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
              activeTab === "AGENCIES" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Agencies ({agencies.length})
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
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
            className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-lg font-bold text-slate-900">Onboard New Travel Agency</h2>
            <p className="text-xs text-slate-500">
              Automatically creates an Agency login account so the agency can sign in and view their
              booked travelers.
            </p>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Destination</label>
                <select
                  required
                  value={agDestId}
                  onChange={(e) => setAgDestId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                >
                  <option value="">-- Select destination --</option>
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.state})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Agency Name</label>
                <input
                  type="text"
                  required
                  value={agName}
                  onChange={(e) => setAgName(e.target.value)}
                  placeholder="e.g., Spiti Snow Leopard Expeditions"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Contact &amp; Login Email
                </label>
                <input
                  type="email"
                  required
                  value={agEmail}
                  onChange={(e) => setAgEmail(e.target.value)}
                  placeholder="spiti@agency.in"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Phone</label>
                <input
                  type="tel"
                  required
                  value={agPhone}
                  onChange={(e) => setAgPhone(e.target.value)}
                  placeholder="+91-98101-99001"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Initial Login Password
                </label>
                <input
                  type="text"
                  required
                  minLength={8}
                  value={agPassword}
                  onChange={(e) => setAgPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Rating</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={agRating}
                    onChange={(e) => setAgRating(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Years</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={agYears}
                    onChange={(e) => setAgYears(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={createAgencyMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#c24e2c] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {createAgencyMutation.isPending ? "Creating..." : "Create Agency & Account"}
            </button>
          </form>

          {/* Agency Directory Table */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-[#FAF9F6] text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Agency</th>
                    <th className="px-4 py-3">Destination</th>
                    <th className="px-4 py-3">Login Email</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {agencies.map((ag) => (
                    <tr key={ag.id} className="hover:bg-stone-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{ag.name}</td>
                      <td className="px-4 py-3 text-slate-600">{ag.destination_name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {ag.login_email}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{ag.phone}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-amber-700">
                        ★ {ag.rating}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PACKAGES */}
      {activeTab === "PACKAGES" && (
        <div className="space-y-6">
          <form
            onSubmit={handlePackageSubmit}
            className="space-y-5 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-lg font-bold text-slate-900">Publish New Tour Package</h2>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Travel Agency</label>
                <select
                  required
                  value={pkgAgencyId}
                  onChange={(e) => setPkgAgencyId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                >
                  <option value="">-- Select agency --</option>
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.destination_name} — {ag.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Package Title</label>
                <input
                  type="text"
                  required
                  value={pkgTitle}
                  onChange={(e) => setPkgTitle(e.target.value)}
                  placeholder="e.g., Spiti Winter Expedition (7 Days)"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Days (Min 5)</label>
                <input
                  type="number"
                  required
                  min={5}
                  max={21}
                  value={pkgDays}
                  onChange={(e) => setPkgDays(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Nights (Min 4)</label>
                <input
                  type="number"
                  required
                  min={4}
                  max={22}
                  value={pkgNights}
                  onChange={(e) => setPkgNights(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Base Price / Person (₹)
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Food Options</label>
                <select
                  value={pkgFood}
                  onChange={(e) => setPkgFood(e.target.value as FoodOption)}
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                >
                  <option value="BOTH">Veg &amp; Non-Veg</option>
                  <option value="VEG">Pure Veg Only</option>
                  <option value="NON_VEG">Non-Veg Only</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Non-Veg Surcharge / Person (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={pkgFood === "VEG"}
                  value={pkgFood === "VEG" ? "0" : pkgNonVegExtra}
                  onChange={(e) => setPkgNonVegExtra(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm disabled:bg-stone-100 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Inns / Hotels Summary
                </label>
                <input
                  type="text"
                  required
                  value={pkgInns}
                  onChange={(e) => setPkgInns(e.target.value)}
                  placeholder="Kaza Heritage Inn • Tabo Valley Lodge"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Top Highlights (comma-separated)
              </label>
              <input
                type="text"
                value={pkgHighlights}
                onChange={(e) => setPkgHighlights(e.target.value)}
                placeholder="Key Monastery, Chandratal Lake, Langza Fossil Village"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            {/* Available Months Multi-Toggle */}
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Operating Departure Months
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ALL_MONTHS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleMonth(m)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      pkgMonths.includes(m)
                        ? "bg-slate-900 text-white"
                        : "bg-stone-100 text-slate-600 hover:bg-stone-200"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic Day 1..N Itinerary Builder */}
            <div className="space-y-3 rounded-2xl border border-stone-200 bg-[#FAF9F6] p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Day-by-Day Itinerary Builder ({itineraryRows.length} Days)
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
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#D95D39]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Day
                </button>
              </div>

              <div className="space-y-3">
                {itineraryRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2.5 rounded-xl border border-stone-200 bg-white p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold uppercase text-slate-400">
                        Day {idx + 1} Title
                      </label>
                      <input
                        type="text"
                        required
                        value={row.title}
                        onChange={(e) => updateItineraryRow(idx, "title", e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] font-semibold uppercase text-slate-400">
                        Places Visited (comma-separated)
                      </label>
                      <input
                        type="text"
                        required
                        value={row.places}
                        onChange={(e) => updateItineraryRow(idx, "places", e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase text-slate-400">
                        Inn / Stay
                      </label>
                      <input
                        type="text"
                        required
                        value={row.inn_name}
                        onChange={(e) => updateItineraryRow(idx, "inn_name", e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase text-slate-400">
                        Meals
                      </label>
                      <input
                        type="text"
                        value={row.meals}
                        onChange={(e) => updateItineraryRow(idx, "meals", e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-end justify-end sm:col-span-1">
                      {itineraryRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setItineraryRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Remove day"
                        >
                          <Trash2 className="h-4 w-4" />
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#c24e2c] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {createPackageMutation.isPending ? "Publishing..." : "Publish Tour Package"}
            </button>
          </form>

          {/* Packages Table */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-[#FAF9F6] text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">Destination &amp; Agency</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Food</th>
                    <th className="px-4 py-3 text-right">Base Price</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {packages.map((p) => (
                    <tr key={p.id} className={p.is_active ? "hover:bg-stone-50" : "bg-stone-50/70 opacity-65"}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{p.title}</td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-slate-800">{p.destination_name}</p>
                        <p className="text-slate-500">{p.agency_name}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {p.days}D / {p.nights}N
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <FoodBadge value={p.food_options} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                        {formatINR(p.base_price_per_person)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            togglePackageMutation.mutate({ id: p.id, is_active: !p.is_active })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-stone-100"
                        >
                          {p.is_active ? (
                            <>
                              <Archive className="h-3.5 w-3.5 text-amber-600" />
                              Archive
                            </>
                          ) : (
                            <>
                              <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                              Restore
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}