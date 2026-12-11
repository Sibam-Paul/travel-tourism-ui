import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  Star,
  Users,
  Utensils,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import { computeLinearPrice } from "@/lib/pricing";
import { DestinationImage } from "@/components/DestinationImage";
import { FoodBadge } from "@/components/FoodBadge";
import type { Booking, FoodChoice, TourPackage } from "@/types";

const MONTH_NAMES = [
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

function createUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getNextDateForMonth(monthName: string): string {
  const targetMonthIdx = MONTH_NAMES.indexOf(monthName);
  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  if (targetMonthIdx === -1) {
    return tomorrow.toISOString().slice(0, 10);
  }

  let year = today.getFullYear();
  let day = 15;

  if (targetMonthIdx < today.getMonth()) {
    year += 1;
  } else if (targetMonthIdx === today.getMonth()) {
    // Pick a date a few days from today if still within the same month
    if (today.getDate() <= 25) {
      day = Math.min(today.getDate() + 4, 28);
    } else {
      year += 1;
      day = 10;
    }
  }

  const mm = String(targetMonthIdx + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function getMonthFromIsoDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return "";
  const monthIdx = Number(parts[1]) - 1;
  return MONTH_NAMES[monthIdx] || "";
}

export function PackageDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const preferredMonth = searchParams.get("month") || "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [numTravelers, setNumTravelers] = useState(1);
  const [selectedFood, setSelectedFood] = useState<FoodChoice>("VEG");
  const [startDate, setStartDate] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [idempotencyKey] = useState(() => createUuid());
  const [submitError, setSubmitError] = useState("");

  const {
    data: pkg,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["package", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await api.get<TourPackage>(`/packages/${id}/`);
      return res.data;
    },
  });

  // Initialize sensible default food choice & future start date once package loads
  useEffect(() => {
    if (!pkg) return;

    if (pkg.food_options === "NON_VEG") {
      setSelectedFood("NON_VEG");
    } else {
      setSelectedFood("VEG");
    }

    const chosenMonth =
      preferredMonth && pkg.available_months.includes(preferredMonth)
        ? preferredMonth
        : pkg.available_months[0] || "December";

    setStartDate(getNextDateForMonth(chosenMonth));
  }, [pkg, preferredMonth]);

  const breakdown = useMemo(() => {
    if (!pkg) return null;
    return computeLinearPrice(
      pkg.base_price_per_person,
      numTravelers,
      selectedFood,
      pkg.non_veg_surcharge_per_person
    );
  }, [pkg, numTravelers, selectedFood]);

  const chosenMonthName = getMonthFromIsoDate(startDate);
  const isMonthValid = Boolean(
    pkg && chosenMonthName && pkg.available_months.includes(chosenMonthName)
  );

  const bookMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<Booking>("/bookings/", {
        package_id: Number(id),
        start_date: startDate,
        num_travelers: numTravelers,
        selected_food: selectedFood,
        special_requests: specialRequests,
        idempotency_key: idempotencyKey,
      });
      return res.data;
    },
    onSuccess: (booking) => {
      queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
      navigate(`/my-plans?booked=${encodeURIComponent(booking.booking_ref)}`);
    },
    onError: (err) => {
      setSubmitError(extractApiError(err, "Could not complete booking."));
    },
  });

  const handleConfirmBooking = (e: FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    if (!isMonthValid && pkg) {
      setSubmitError(
        `This package operates in ${pkg.available_months.join(", ")}. Pick a date in one of those months.`
      );
      return;
    }
    bookMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-64 animate-pulse rounded-3xl bg-stone-200" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-stone-200 lg:col-span-8" />
          <div className="h-96 animate-pulse rounded-2xl bg-stone-200 lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (isError || !pkg) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
        <p className="text-sm font-medium text-red-700">
          {extractApiError(error, "Package not found.")}
        </p>
        <Link
          to="/explore"
          className="mt-4 inline-block rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <Link
        to={`/destinations/${pkg.destination_slug}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {pkg.destination_name} agencies
      </Link>

      {/* Main 2-Column Layout */}
      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Left Column: Hero, Agency Info, Day-by-Day Itinerary */}
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xs">
            <div className="relative">
              <DestinationImage
                name={pkg.destination_name}
                state={pkg.destination?.state}
                imageKey={pkg.destination?.image_key}
                imageUrl={pkg.destination?.image_url}
                className="h-64 w-full sm:h-72"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
              <div className="absolute bottom-5 left-6 right-6 text-white">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur-xs">
                    <MapPin className="h-3.5 w-3.5 text-amber-300" />
                    {pkg.destination_name}
                    {pkg.destination?.state ? `, ${pkg.destination.state}` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur-xs">
                    <Clock className="h-3.5 w-3.5" />
                    {pkg.days} Days / {pkg.nights} Nights
                  </span>
                </div>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{pkg.title}</h1>
              </div>
            </div>

            {/* Agency Contact & Inclusions Bar */}
            <div className="grid gap-4 border-t border-stone-100 p-6 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Operated By
                </p>
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#D95D39]" />
                  <span className="font-bold text-slate-900">{pkg.agency.name}</span>
                  {pkg.agency.rating && (
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-700">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {pkg.agency.rating}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" />
                    {pkg.agency.contact_email}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" />
                    {pkg.agency.phone}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Stays &amp; Dining
                </p>
                <p className="flex items-start gap-1.5 text-xs text-slate-700">
                  <BedDouble className="mt-0.5 h-4 w-4 shrink-0 text-[#D95D39]" />
                  <span>{pkg.inns_summary}</span>
                </p>
                <div className="pt-0.5">
                  <FoodBadge value={pkg.food_options} />
                </div>
              </div>
            </div>
          </div>

          {/* Day-by-Day Itinerary Timeline */}
          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xs">
            <h2 className="text-xl font-bold text-slate-900">
              Day-by-Day Tour Plan ({pkg.days} Days)
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Complete sightseeing schedule, overnight inns, and meal plan curated by{" "}
              {pkg.agency.name}.
            </p>

            <div className="mt-6 space-y-5">
              {(pkg.itinerary_days || []).map((dayItem, idx) => (
                <div
                  key={dayItem.day}
                  className="relative pl-10 before:absolute before:bottom-0 before:left-4 before:top-9 before:w-px before:bg-stone-200 last:before:hidden"
                >
                  <span className="absolute left-0 top-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                    D{dayItem.day || idx + 1}
                  </span>

                  <div className="rounded-2xl border border-stone-200 bg-[#FAF9F6] p-4">
                    <h3 className="text-base font-bold text-slate-900">{dayItem.title}</h3>

                    {dayItem.places_visited && dayItem.places_visited.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {dayItem.places_visited.map((place, pIdx) => (
                          <span
                            key={pIdx}
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-stone-200"
                          >
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            {place}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-stone-200/80 pt-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <BedDouble className="h-3.5 w-3.5 text-[#D95D39]" />
                        <strong>Stay:</strong> {dayItem.inn_name}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Utensils className="h-3.5 w-3.5 text-emerald-600" />
                        <strong>Meals:</strong> {dayItem.meals}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Sticky Linear Price Calculator & Checkout */}
        <aside className="lg:sticky lg:top-24 lg:col-span-5 xl:col-span-4">
          <form
            onSubmit={handleConfirmBooking}
            className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-baseline justify-between border-b border-stone-100 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Trip Price Calculator
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatINR(pkg.base_price_per_person)}
                  <span className="text-xs font-normal text-slate-500"> / person</span>
                </p>
              </div>
              <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                {pkg.days}D / {pkg.nights}N
              </span>
            </div>

            <div className="mt-5 space-y-5">
              {/* Start Date & Quick Month Picker */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <Calendar className="h-3.5 w-3.5 text-[#D95D39]" />
                  Departure Date
                </label>
                <input
                  type="date"
                  required
                  min={todayIso}
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setSubmitError("");
                  }}
                  className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {pkg.available_months.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setStartDate(getNextDateForMonth(m));
                        setSubmitError("");
                      }}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                        chosenMonthName === m
                          ? "bg-slate-900 text-white"
                          : "bg-stone-100 text-slate-600 hover:bg-stone-200"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                {startDate && !isMonthValid && (
                  <p className="mt-1.5 text-xs text-red-600">
                    {chosenMonthName} is not an active departure month. Click an available month
                    above.
                  </p>
                )}
              </div>

              {/* Travelers Stepper */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <Users className="h-3.5 w-3.5 text-[#D95D39]" />
                  Number of Travelers (1–12)
                </label>
                <div className="mt-1.5 flex items-center justify-between rounded-xl border border-stone-300 bg-[#FAF9F6] px-3 py-2">
                  <button
                    type="button"
                    disabled={numTravelers <= 1}
                    onClick={() => setNumTravelers((n) => Math.max(1, n - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 shadow-xs transition hover:bg-stone-100 disabled:opacity-40"
                    aria-label="Decrease travelers"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="text-base font-bold text-slate-900">
                    {numTravelers} {numTravelers === 1 ? "Person" : "Persons"}
                  </span>
                  <button
                    type="button"
                    disabled={numTravelers >= 12}
                    onClick={() => setNumTravelers((n) => Math.min(12, n + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 shadow-xs transition hover:bg-stone-100 disabled:opacity-40"
                    aria-label="Increase travelers"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Meal Preference */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <Utensils className="h-3.5 w-3.5 text-[#D95D39]" />
                  Meal Preference
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={pkg.food_options === "NON_VEG"}
                    onClick={() => setSelectedFood("VEG")}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      selectedFood === "VEG"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-stone-200 bg-white text-slate-600 hover:bg-stone-50"
                    }`}
                  >
                    Pure Veg
                  </button>
                  <button
                    type="button"
                    disabled={pkg.food_options === "VEG"}
                    onClick={() => setSelectedFood("NON_VEG")}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      selectedFood === "NON_VEG"
                        ? "border-red-600 bg-red-50 text-red-800"
                        : "border-stone-200 bg-white text-slate-600 hover:bg-stone-50"
                    }`}
                  >
                    Non-Veg
                    {parseFloat(pkg.non_veg_surcharge_per_person) > 0 &&
                      pkg.food_options !== "VEG" && (
                        <span className="block text-[10px] font-normal">
                          +{formatINR(pkg.non_veg_surcharge_per_person)}/person
                        </span>
                      )}
                  </button>
                </div>
              </div>

              {/* Optional Special Requests */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Special Requests (Optional)
                </label>
                <textarea
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Room preference, dietary notes, pickup info..."
                  className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              {/* Live Price Breakdown */}
              {breakdown && (
                <div className="space-y-2 rounded-2xl bg-[#FAF9F6] p-4 text-sm ring-1 ring-stone-200">
                  <div className="flex justify-between text-slate-600">
                    <span>
                      Base ({formatINR(breakdown.basePerPerson)} × {numTravelers})
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatINR(breakdown.basePerPerson * numTravelers)}
                    </span>
                  </div>

                  {breakdown.foodSurchargePerPerson > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Non-Veg Meals ({formatINR(breakdown.foodSurchargePerPerson)} ×{" "}
                        {numTravelers})
                      </span>
                      <span className="font-medium text-slate-900">
                        {formatINR(breakdown.foodSurchargePerPerson * numTravelers)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-600">
                    <span>GST (5%)</span>
                    <span className="font-medium text-slate-900">{formatINR(breakdown.gst)}</span>
                  </div>

                  <div className="flex justify-between border-t border-stone-200 pt-2.5 text-base font-bold text-slate-900">
                    <span>Total Payable</span>
                    <span className="text-[#D95D39]">{formatINR(breakdown.total)}</span>
                  </div>
                </div>
              )}

              {submitError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={bookMutation.isPending || !isMonthValid}
                className="w-full rounded-xl bg-[#D95D39] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#c24e2c] disabled:opacity-60"
              >
                {bookMutation.isPending ? "Confirming your trip..." : "Confirm & Book Trip"}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Instant booking sync directly to {pkg.agency.name}
              </p>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}