import { useMemo, useState, type FormEvent } from "react";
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
import { resolveDestinationImage } from "@/lib/destinationImages";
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
  const [foodOverride, setFoodOverride] = useState<{ pkgId: number; value: FoodChoice } | null>(
    null
  );
  const [dateOverride, setDateOverride] = useState<{ pkgId: number; value: string } | null>(null);
  const [specialRequests, setSpecialRequests] = useState("");
  const [idempotencyKey] = useState(() => createUuid());
  const [submitError, setSubmitError] = useState("");

  const {
    data: pkg,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["package", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await api.get<TourPackage>(`/packages/${id}/`);
      return res.data;
    },
  });

  const selectedFood: FoodChoice = useMemo(() => {
    if (!pkg) return "VEG";
    if (foodOverride && foodOverride.pkgId === pkg.id) return foodOverride.value;
    return pkg.food_options === "NON_VEG" ? "NON_VEG" : "VEG";
  }, [pkg, foodOverride]);

  const startDate: string = useMemo(() => {
    if (!pkg) return "";
    if (dateOverride && dateOverride.pkgId === pkg.id) return dateOverride.value;
    const chosenMonth =
      preferredMonth && pkg.available_months.includes(preferredMonth)
        ? preferredMonth
        : pkg.available_months[0] || "December";
    return getNextDateForMonth(chosenMonth);
  }, [pkg, dateOverride, preferredMonth]);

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
        <div className="h-64 animate-pulse rounded-xl border border-line bg-card" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-xl border border-line bg-card lg:col-span-8" />
          <div className="h-96 animate-pulse rounded-xl border border-line bg-card lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (isError || !pkg) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-700/60 dark:bg-[#2B1A19]"
      >
        <p className="text-sm font-medium text-red-800 dark:text-red-300">
          {extractApiError(error, "Package not found.")}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
          >
            Retry
          </button>
          <Link
            to="/explore"
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            Back to Destinations
          </Link>
        </div>
      </div>
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const coverPhoto = resolveDestinationImage({
    image_url: pkg.effective_image_url || pkg.image_url || pkg.destination?.image_url,
    image_key: pkg.destination?.image_key || pkg.destination_image_key,
    slug: pkg.destination?.slug || pkg.destination_slug,
  });

  return (
    <div className="space-y-6">
      <Link
        to={`/destinations/${pkg.destination_slug}`}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to {pkg.destination_name} agencies</span>
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left Column: Hero, Agency Info, Day-by-Day Itinerary */}
        <div className="min-w-0 space-y-6 lg:col-span-7 xl:col-span-8">
          <div className="overflow-hidden rounded-xl border border-line bg-card">
            <div className="relative">
              <DestinationImage
                name={pkg.destination_name}
                state={pkg.destination?.state || pkg.destination_state}
                imageKey={pkg.destination?.image_key || pkg.destination_image_key}
                imageUrl={coverPhoto}
                priority
                className="h-56 w-full sm:h-72"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15"
                aria-hidden="true"
              />
              <div className="absolute bottom-4 left-4 right-4 text-white sm:bottom-5 sm:left-6 sm:right-6">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#F4F1EA]">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#141311]/90 px-3 py-1">
                    <MapPin className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    {pkg.destination_name}
                    {pkg.destination?.state ? `, ${pkg.destination.state}` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#141311]/90 px-3 py-1 font-mono tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    {pkg.days} Days / {pkg.nights} Nights
                  </span>
                </div>
                <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {pkg.title}
                </h1>
              </div>
            </div>

            <div className="grid gap-4 border-t border-line p-5 sm:grid-cols-2 sm:p-6">
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-semibold text-ink-muted">Operated by</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Building2
                    className="h-4 w-4 shrink-0 text-accent-link"
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-ink">{pkg.agency.name}</span>
                  {pkg.agency.rating && (
                    <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                      <Star
                        className="h-3.5 w-3.5 fill-amber-500 text-amber-600 dark:text-amber-300"
                        aria-hidden="true"
                      />
                      {pkg.agency.rating}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
                  <span className="inline-flex min-w-0 items-center gap-1 break-all">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                    <span className="font-mono">{pkg.agency.contact_email}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                    {pkg.agency.phone}
                  </span>
                </div>
              </div>

              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-semibold text-ink-muted">Stays &amp; dining</p>
                <p className="flex items-start gap-1.5 text-xs text-ink-secondary">
                  <BedDouble
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent-link"
                    aria-hidden="true"
                  />
                  <span>{pkg.inns_summary}</span>
                </p>
                <div className="pt-0.5">
                  <FoodBadge value={pkg.food_options} />
                </div>
              </div>
            </div>
          </div>

          {/* Day-by-Day Itinerary Timeline */}
          <div className="rounded-xl border border-line bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink sm:text-xl">Day-by-Day Itinerary</h2>
              <span className="rounded-md border border-line bg-subtle px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-ink-secondary">
                {pkg.days} Days
              </span>
            </div>
            <p className="mt-1 text-sm text-ink-secondary">
              Daily sightseeing schedule, overnight inns, and meal plan operated by{" "}
              {pkg.agency.name}.
            </p>

            <div className="mt-6 space-y-5">
              {(pkg.itinerary_days || []).map((dayItem, idx) => (
                <div
                  key={dayItem.day}
                  className="relative pl-10 before:absolute before:bottom-0 before:left-4 before:top-9 before:w-px before:bg-line last:before:hidden"
                >
                  <span className="absolute left-0 top-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-ink font-mono text-xs font-semibold tabular-nums text-canvas">
                    D{dayItem.day || idx + 1}
                  </span>

                  <div className="rounded-xl border border-line bg-subtle p-4">
                    <h3 className="text-base font-semibold text-ink">{dayItem.title}</h3>

                    {dayItem.places_visited && dayItem.places_visited.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {dayItem.places_visited.map((place, pIdx) => (
                          <span
                            key={pIdx}
                            className="inline-flex items-center gap-1 rounded-md border border-line bg-card px-2.5 py-1 text-xs font-medium text-ink-secondary"
                          >
                            <CheckCircle2
                              className="h-3 w-3 shrink-0 text-emerald-700 dark:text-emerald-300"
                              aria-hidden="true"
                            />
                            {place}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line pt-3 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <BedDouble
                          className="h-3.5 w-3.5 shrink-0 text-accent-link"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-semibold text-ink">Stay:</strong>{" "}
                          {dayItem.inn_name}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Utensils
                          className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-semibold text-ink">Meals:</strong> {dayItem.meals}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Sticky Linear Price Calculator & Checkout */}
        <aside className="min-w-0 lg:sticky lg:top-24 lg:col-span-5 xl:col-span-4">
          <form
            onSubmit={handleConfirmBooking}
            className="rounded-xl border border-line bg-card p-5 sm:p-6"
          >
            <div className="flex items-baseline justify-between gap-2 border-b border-line pb-4">
              <div>
                <p className="text-xs font-semibold text-ink-muted">Trip price calculator</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                  {formatINR(pkg.base_price_per_person)}
                  <span className="font-sans text-xs font-normal text-ink-secondary">
                    {" "}
                    / person
                  </span>
                </p>
              </div>
              <span className="shrink-0 rounded-md border border-line bg-subtle px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-ink">
                {pkg.days}D / {pkg.nights}N
              </span>
            </div>

            <div className="mt-5 space-y-5">
              {/* Start Date & Quick Month Picker */}
              <div>
                <label
                  htmlFor="booking-start-date"
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary"
                >
                  <Calendar className="h-3.5 w-3.5 text-accent-link" aria-hidden="true" />
                  <span>Departure Date</span>
                </label>
                <input
                  id="booking-start-date"
                  type="date"
                  required
                  min={todayIso}
                  value={startDate}
                  onChange={(e) => {
                    setDateOverride({ pkgId: pkg.id, value: e.target.value });
                    setSubmitError("");
                  }}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 font-mono text-sm tabular-nums text-ink transition-colors duration-150 focus:border-accent focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {pkg.available_months.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setDateOverride({ pkgId: pkg.id, value: getNextDateForMonth(m) });
                        setSubmitError("");
                      }}
                      className={`min-h-8 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                        chosenMonthName === m
                          ? "bg-ink text-canvas"
                          : "border border-line bg-subtle text-ink-secondary hover:bg-well hover:text-ink"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                {startDate && !isMonthValid && (
                  <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-300">
                    {chosenMonthName} is not an active departure month. Choose an available month
                    above.
                  </p>
                )}
              </div>

              {/* Travelers Stepper */}
              <div>
                <p
                  id="travelers-stepper-label"
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary"
                >
                  <Users className="h-3.5 w-3.5 text-accent-link" aria-hidden="true" />
                  <span>Travelers (1 to 12)</span>
                </p>
                <div
                  role="group"
                  aria-labelledby="travelers-stepper-label"
                  className="mt-1.5 flex items-center justify-between rounded-lg border border-control bg-subtle px-2 py-1.5"
                >
                  <button
                    type="button"
                    disabled={numTravelers <= 1}
                    onClick={() => setNumTravelers((n) => Math.max(1, n - 1))}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-card text-ink transition-colors duration-150 hover:bg-elevated disabled:opacity-40"
                    aria-label="Decrease travelers"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                    {numTravelers} {numTravelers === 1 ? "Person" : "Persons"}
                  </span>
                  <button
                    type="button"
                    disabled={numTravelers >= 12}
                    onClick={() => setNumTravelers((n) => Math.min(12, n + 1))}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-card text-ink transition-colors duration-150 hover:bg-elevated disabled:opacity-40"
                    aria-label="Increase travelers"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Meal Preference */}
              <div>
                <p
                  id="meal-preference-label"
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary"
                >
                  <Utensils className="h-3.5 w-3.5 text-accent-link" aria-hidden="true" />
                  <span>Meal Preference</span>
                </p>
                <div
                  role="group"
                  aria-labelledby="meal-preference-label"
                  className="mt-1.5 grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    disabled={pkg.food_options === "NON_VEG"}
                    aria-pressed={selectedFood === "VEG"}
                    onClick={() => setFoodOverride({ pkgId: pkg.id, value: "VEG" })}
                    className={`min-h-11 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors duration-150 disabled:opacity-40 ${
                      selectedFood === "VEG"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-[#182922] dark:text-emerald-300"
                        : "border-control bg-card text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    Pure Veg
                  </button>
                  <button
                    type="button"
                    disabled={pkg.food_options === "VEG"}
                    aria-pressed={selectedFood === "NON_VEG"}
                    onClick={() => setFoodOverride({ pkgId: pkg.id, value: "NON_VEG" })}
                    className={`min-h-11 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors duration-150 disabled:opacity-40 ${
                      selectedFood === "NON_VEG"
                        ? "border-red-600 bg-red-50 text-red-800 dark:border-red-500 dark:bg-[#2B1A19] dark:text-red-300"
                        : "border-control bg-card text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    <span>Non-Veg</span>
                    {parseFloat(pkg.non_veg_surcharge_per_person) > 0 &&
                      pkg.food_options !== "VEG" && (
                        <span className="block font-mono text-[11px] font-normal tabular-nums">
                          +{formatINR(pkg.non_veg_surcharge_per_person)}/person
                        </span>
                      )}
                  </button>
                </div>
              </div>

              {/* Optional Special Requests */}
              <div>
                <label
                  htmlFor="booking-special-requests"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Special Requests (Optional)
                </label>
                <textarea
                  id="booking-special-requests"
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Room preference, dietary notes, pickup info..."
                  className="mt-1.5 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
                />
              </div>

              {/* Live Price Breakdown */}
              {breakdown && (
                <div className="space-y-2 rounded-xl border border-line bg-subtle p-4 text-sm">
                  <div className="flex justify-between gap-2 text-ink-secondary">
                    <span>
                      Base (
                      <span className="font-mono tabular-nums">
                        {formatINR(breakdown.basePerPerson)} × {numTravelers}
                      </span>
                      )
                    </span>
                    <span className="font-mono font-medium tabular-nums text-ink">
                      {formatINR(breakdown.basePerPerson * numTravelers)}
                    </span>
                  </div>

                  {breakdown.foodSurchargePerPerson > 0 && (
                    <div className="flex justify-between gap-2 text-ink-secondary">
                      <span>
                        Non-Veg Meals (
                        <span className="font-mono tabular-nums">
                          {formatINR(breakdown.foodSurchargePerPerson)} × {numTravelers}
                        </span>
                        )
                      </span>
                      <span className="font-mono font-medium tabular-nums text-ink">
                        {formatINR(breakdown.foodSurchargePerPerson * numTravelers)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between gap-2 text-ink-secondary">
                    <span>GST (5%)</span>
                    <span className="font-mono font-medium tabular-nums text-ink">
                      {formatINR(breakdown.gst)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-2 border-t border-line pt-2.5 text-base font-semibold text-ink">
                    <span>Total Payable</span>
                    <span className="font-mono tabular-nums text-accent-link">
                      {formatINR(breakdown.total)}
                    </span>
                  </div>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
                >
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={bookMutation.isPending || !isMonthValid}
                className="min-h-11 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
              >
                {bookMutation.isPending ? "Confirming your trip..." : "Confirm & Book Trip"}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-xs text-ink-muted">
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300"
                  aria-hidden="true"
                />
                <span>Booking syncs directly to {pkg.agency.name}</span>
              </p>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}
