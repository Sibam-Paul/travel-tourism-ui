// src/features/tourist/PackageDetailPage.tsx
import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Minus, Plus, Star } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { resolveDestinationImage } from "@/lib/destinationImages";
import { formatINR } from "@/lib/formatters";
import { computeLinearPrice } from "@/lib/pricing";
import { softRefresh } from "@/lib/sync";
import { DestinationImage } from "@/components/DestinationImage";
import { FoodBadge } from "@/components/FoodBadge";
import { GPayPaymentModal } from "@/features/tourist/GPayPaymentModal";
import { PaymentReceiptModal } from "@/features/tourist/PaymentReceiptModal";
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
  const [customPayNow, setCustomPayNow] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => createUuid());
  const [submitError, setSubmitError] = useState("");
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [receiptBookingId, setReceiptBookingId] = useState<number | null>(null);
  const [receiptBookingRef, setReceiptBookingRef] = useState<string | null>(null);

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

  const totalPayable = breakdown?.total ?? 0;
  const payNowInput =
    customPayNow === null ? (totalPayable ? totalPayable.toFixed(2) : "") : customPayNow;
  const payNowNumber = Number(payNowInput);
  const isPayNowValid =
    payNowInput.trim() !== "" &&
    Number.isFinite(payNowNumber) &&
    payNowNumber >= 1 &&
    payNowNumber <= totalPayable + 0.001;
  const balanceDueLater = isPayNowValid
    ? Math.max(0, Math.round((totalPayable - payNowNumber) * 100) / 100)
    : 0;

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
    onSuccess: async (booking) => {
      await softRefresh(queryClient, "BOOKING_MUTATION");
      setCreatedBooking(booking);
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
        `This plan operates in ${pkg.available_months.join(", ")}. Pick a departure date in one of those months.`
      );
      return;
    }
    if (!isPayNowValid) {
      setSubmitError(`Enter an amount between ₹1 and ${formatINR(totalPayable)} to pay now.`);
      return;
    }
    bookMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="space-y-6 pb-24 md:pb-8">
        <div className="h-72 rounded-2xl border border-line bg-subtle" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-96 rounded-2xl border border-line bg-subtle lg:col-span-7 xl:col-span-8" />
          <div className="h-96 rounded-2xl border border-line bg-subtle lg:col-span-5 xl:col-span-4" />
        </div>
      </div>
    );
  }

  if (isError || !pkg) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-700/25 bg-red-50/80 p-8 text-center dark:border-red-400/25 dark:bg-[#291B1A]"
      >
        <p className="text-sm font-medium text-red-800 dark:text-red-300">
          {extractApiError(error, "Package not found.")}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-control bg-card px-4 py-2 text-xs font-medium text-ink hover:bg-subtle"
          >
            Retry
          </button>
          <Link
            to="/explore"
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink hover:bg-accent-hover"
          >
            Explore destinations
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
    <>
      <div className="animate-editorial-enter space-y-6 pb-36 md:pb-10">
        <Link
          to={`/destinations/${pkg.destination_slug}`}
          className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Back to {pkg.destination_name}</span>
        </Link>

        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Left Column: Visual Plate, Agency Info & Route Timeline */}
          <div className="min-w-0 space-y-6 lg:col-span-7 xl:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-line bg-card">
              <div className="relative">
                <DestinationImage
                  name={pkg.destination_name}
                  state={pkg.destination?.state || pkg.destination_state}
                  imageKey={pkg.destination?.image_key || pkg.destination_image_key}
                  imageUrl={coverPhoto}
                  priority
                  className="h-56 w-full sm:h-80"
                />
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-[#141311]/95 via-[#141311]/70 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-7 sm:right-7">
                  <p className="text-xs font-medium text-[#E8C89E]">
                    {pkg.destination_name}
                    {pkg.destination?.state ? `, ${pkg.destination.state}` : ""}
                    {" · "}
                    <span className="font-mono tabular-nums">
                      {pkg.days} Days / {pkg.nights} Nights
                    </span>
                  </p>
                  <h1 className="mt-1.5 break-words font-display text-2xl font-normal tracking-tight text-[#EFE9DE] sm:text-4xl">
                    {pkg.title}
                  </h1>
                </div>
              </div>

              <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                <div className="min-w-0 space-y-1.5 p-4 sm:p-6">
                  <p className="text-xs text-ink-muted">Operated by</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-medium text-ink">{pkg.agency.name}</span>
                    {pkg.agency.rating && (
                      <span className="inline-flex items-center gap-0.5 font-mono text-xs tabular-nums text-ink-secondary">
                        <Star
                          className="h-3.5 w-3.5 fill-amber-500 text-amber-600 dark:fill-amber-400 dark:text-amber-300"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        {pkg.agency.rating}
                      </span>
                    )}
                  </div>
                  <p className="break-all font-mono text-xs text-ink-secondary">
                    {pkg.agency.contact_email}
                  </p>
                  <p className="font-mono text-xs tabular-nums text-ink-muted">{pkg.agency.phone}</p>
                </div>

                <div className="min-w-0 space-y-2 p-4 sm:p-6">
                  <p className="text-xs text-ink-muted">Stays &amp; meals</p>
                  <p className="break-words text-sm leading-relaxed text-ink-secondary">
                    {pkg.inns_summary}
                  </p>
                  <div>
                    <FoodBadge value={pkg.food_options} />
                  </div>
                </div>
              </div>
            </div>

            {/* Editorial Route Timeline */}
            <section className="rounded-2xl border border-line bg-card p-5 sm:p-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-4">
                <div>
                  <h2 className="font-display text-2xl font-normal tracking-tight text-ink">
                    Day-by-Day Itinerary
                  </h2>
                  <p className="mt-1 text-xs text-ink-muted">
                    Sightseeing schedule, overnight stays, and meals by {pkg.agency.name}
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-ink-secondary">
                  {pkg.days} days
                </span>
              </div>

              <ol className="mt-6">
                {(pkg.itinerary_days || []).map((dayItem, idx) => {
                  const dayNum = String(dayItem.day || idx + 1).padStart(2, "0");
                  return (
                    <li
                      key={dayItem.day || idx}
                      className="relative pb-7 pl-11 last:pb-0 before:absolute before:bottom-0 before:left-[15px] before:top-9 before:w-px before:bg-line last:before:hidden sm:pl-12"
                    >
                      <span className="absolute left-0 top-0.5 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-subtle font-mono text-xs font-medium tabular-nums text-ink">
                        {dayNum}
                      </span>

                      <div className="min-w-0 space-y-2">
                        <h3 className="break-words text-base font-medium text-ink">
                          {dayItem.title}
                        </h3>

                        {dayItem.places_visited && dayItem.places_visited.length > 0 && (
                          <p className="break-words text-sm leading-relaxed text-ink-secondary">
                            {dayItem.places_visited.join(" · ")}
                          </p>
                        )}

                        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
                          <span>
                            <span className="text-ink-secondary">Stay:</span> {dayItem.inn_name}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            <span className="text-ink-secondary">Meals:</span> {dayItem.meals}
                          </span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>

          {/* Right Column: Sticky Linear Calculator */}
          <aside
            id="booking-calculator"
            className="min-w-0 scroll-mt-20 lg:sticky lg:top-24 lg:col-span-5 xl:col-span-4"
          >
            <form
              onSubmit={handleConfirmBooking}
              className="rounded-2xl border border-line bg-card p-5 sm:p-6"
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-line pb-4">
                <div>
                  <p className="text-xs text-ink-muted">Per person</p>
                  <p className="mt-0.5 font-mono text-2xl font-medium tabular-nums text-ink">
                    {formatINR(pkg.base_price_per_person)}
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-ink-secondary">
                  {pkg.days}D / {pkg.nights}N
                </span>
              </div>

              <div className="mt-5 space-y-5">
                {/* Departure Date & Operating Months */}
                <div>
                  <label
                    htmlFor="booking-start-date"
                    className="block text-xs font-medium text-ink-secondary"
                  >
                    Departure date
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
                    className="mt-1.5 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 font-mono text-base tabular-nums text-ink transition-colors duration-150 focus:border-accent focus:outline-none sm:text-sm"
                  />
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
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
                            : "border border-line bg-subtle text-ink-secondary hover:border-control hover:text-ink"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  {startDate && !isMonthValid && (
                    <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-300">
                      {chosenMonthName} is outside this plan&apos;s active months. Select an active
                      month above.
                    </p>
                  )}
                </div>

                {/* Travelers Stepper */}
                <div>
                  <p id="travelers-stepper-label" className="text-xs font-medium text-ink-secondary">
                    Travelers
                  </p>
                  <div
                    role="group"
                    aria-labelledby="travelers-stepper-label"
                    className="mt-1.5 flex items-center justify-between rounded-lg border border-control bg-subtle p-1"
                  >
                    <button
                      type="button"
                      disabled={numTravelers <= 1}
                      onClick={() => setNumTravelers((n) => Math.max(1, n - 1))}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-card text-ink transition-colors duration-150 hover:bg-elevated disabled:opacity-40"
                      aria-label="Decrease travelers"
                    >
                      <Minus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </button>
                    <span className="font-mono text-sm font-medium tabular-nums text-ink">
                      {numTravelers} {numTravelers === 1 ? "Person" : "Persons"}
                    </span>
                    <button
                      type="button"
                      disabled={numTravelers >= 12}
                      onClick={() => setNumTravelers((n) => Math.min(12, n + 1))}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-card text-ink transition-colors duration-150 hover:bg-elevated disabled:opacity-40"
                      aria-label="Increase travelers"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Meal Preference */}
                <div>
                  <p id="meal-preference-label" className="text-xs font-medium text-ink-secondary">
                    Meal preference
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
                      className={`min-h-11 rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 disabled:opacity-40 ${
                        selectedFood === "VEG"
                          ? "border-emerald-700/50 bg-emerald-50/80 text-emerald-800 dark:border-emerald-400/50 dark:bg-[#192821] dark:text-emerald-300"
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
                      className={`min-h-11 rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 disabled:opacity-40 ${
                        selectedFood === "NON_VEG"
                          ? "border-red-700/50 bg-red-50/80 text-red-800 dark:border-red-400/50 dark:bg-[#291B1A] dark:text-red-300"
                          : "border-control bg-card text-ink-secondary hover:bg-subtle hover:text-ink"
                      }`}
                    >
                      <span>Non-Veg</span>
                      {parseFloat(pkg.non_veg_surcharge_per_person) > 0 &&
                        pkg.food_options !== "VEG" && (
                          <span className="block font-mono text-[11px] font-normal tabular-nums">
                            +{formatINR(pkg.non_veg_surcharge_per_person)}/p
                          </span>
                        )}
                    </button>
                  </div>
                </div>

                {/* Optional Special Requests */}
                <div>
                  <label
                    htmlFor="booking-special-requests"
                    className="block text-xs font-medium text-ink-secondary"
                  >
                    Special requests (optional)
                  </label>
                  <textarea
                    id="booking-special-requests"
                    rows={2}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Room notes, dietary details, arrival time"
                    className="mt-1.5 w-full rounded-lg border border-control bg-input px-3 py-2 text-base text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none sm:text-sm"
                  />
                </div>

                {/* Linear Breakdown */}
                {breakdown && (
                  <div className="space-y-2 rounded-xl bg-subtle p-4 text-sm">
                    <div className="flex justify-between gap-2 text-ink-secondary">
                      <span>
                        Base (
                        <span className="font-mono tabular-nums">
                          {formatINR(breakdown.basePerPerson)} × {numTravelers}
                        </span>
                        )
                      </span>
                      <span className="font-mono tabular-nums text-ink">
                        {formatINR(breakdown.basePerPerson * numTravelers)}
                      </span>
                    </div>

                    {breakdown.foodSurchargePerPerson > 0 && (
                      <div className="flex justify-between gap-2 text-ink-secondary">
                        <span>
                          Non-Veg (
                          <span className="font-mono tabular-nums">
                            {formatINR(breakdown.foodSurchargePerPerson)} × {numTravelers}
                          </span>
                          )
                        </span>
                        <span className="font-mono tabular-nums text-ink">
                          {formatINR(breakdown.foodSurchargePerPerson * numTravelers)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between gap-2 text-ink-secondary">
                      <span>GST (5%)</span>
                      <span className="font-mono tabular-nums text-ink">
                        {formatINR(breakdown.gst)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-2 border-t border-line pt-2.5 text-base font-medium text-ink">
                      <span>Total payable</span>
                      <span className="font-mono tabular-nums text-accent-link">
                        {formatINR(breakdown.total)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Pay Your Choice Now */}
                {breakdown && (
                  <div className="space-y-2.5 rounded-xl border border-line bg-card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="booking-pay-now" className="text-xs font-medium text-ink">
                        Amount to pay now (₹)
                      </label>
                      {customPayNow !== null && (
                        <button
                          type="button"
                          onClick={() => setCustomPayNow(null)}
                          className="font-mono text-[11px] font-medium text-accent-link hover:underline"
                        >
                          Full ({formatINR(totalPayable)})
                        </button>
                      )}
                    </div>

                    <input
                      id="booking-pay-now"
                      type="number"
                      min={1}
                      max={totalPayable}
                      step="0.01"
                      value={payNowInput}
                      onChange={(e) => {
                        setCustomPayNow(e.target.value);
                        setSubmitError("");
                      }}
                      className="min-h-11 w-full rounded-lg border border-control bg-input px-3 py-2 font-mono text-base tabular-nums text-ink focus:border-accent focus:outline-none sm:min-h-10 sm:text-sm"
                    />

                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { label: "25%", amt: Math.max(1, Math.round(totalPayable * 0.25)) },
                        { label: "50%", amt: Math.max(1, Math.round(totalPayable * 0.5)) },
                        { label: "Full", amt: totalPayable },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setCustomPayNow(
                              preset.label === "Full" ? null : preset.amt.toFixed(2)
                            );
                            setSubmitError("");
                          }}
                          className="min-h-9 rounded-md border border-line bg-subtle px-2 py-1 font-mono text-[11px] text-ink-secondary transition-colors duration-150 hover:border-control hover:text-ink"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    {isPayNowValid ? (
                      <div className="flex items-center justify-between border-t border-line pt-2 text-xs">
                        <span className="text-ink-muted">Balance due later</span>
                        <span className="font-mono font-medium tabular-nums text-ink">
                          {balanceDueLater > 0 ? formatINR(balanceDueLater) : "₹0 (Paid in full)"}
                        </span>
                      </div>
                    ) : (
                      <p className="text-[11px] font-medium text-red-700 dark:text-red-300">
                        Enter an amount between ₹1 and {formatINR(totalPayable)}.
                      </p>
                    )}
                  </div>
                )}

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-700/25 bg-red-50/80 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                  >
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={bookMutation.isPending || !isMonthValid || !isPayNowValid}
                  className="min-h-11 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover active:scale-[0.99] disabled:opacity-60"
                >
                  {bookMutation.isPending
                    ? "Creating booking..."
                    : `Book & pay ${formatINR(isPayNowValid ? payNowNumber : totalPayable)} via GPay`}
                </button>

                <p className="text-center text-xs text-ink-muted">
                  Syncs directly to {pkg.agency.name}
                </p>
              </div>
            </form>
          </aside>
        </div>
      </div>

      {/* Sticky Mobile Jump Bar (sits cleanly above MobileBottomNav) */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-3 border-t border-line bg-card/95 px-4 py-2.5 backdrop-blur-md md:bottom-0 lg:hidden">
        <div className="min-w-0">
          <p className="text-[11px] text-ink-muted">
            Total ({numTravelers}p incl. GST)
          </p>
          <p className="font-mono text-base font-medium tabular-nums text-ink">
            {formatINR(totalPayable)}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            document
              .getElementById("booking-calculator")
              ?.scrollIntoView({ behavior: "smooth", block: "start" })
          }
          className="min-h-10 shrink-0 rounded-lg bg-accent px-4 text-xs font-medium text-accent-ink transition-transform duration-100 active:scale-95"
        >
          Book &amp; pay
        </button>
      </div>

      <GPayPaymentModal
        open={Boolean(createdBooking)}
        booking={createdBooking}
        initialAmount={isPayNowValid ? payNowNumber.toFixed(2) : undefined}
        cancelLabel="Pay later from My Plans"
        onBookingUpdated={(updated) => {
          setCreatedBooking(updated);
          void softRefresh(queryClient, "PAYMENT_MUTATION");
        }}
        onViewReceipt={(bookingId) => {
          setReceiptBookingRef(createdBooking?.booking_ref ?? null);
          setCreatedBooking(null);
          setReceiptBookingId(bookingId);
        }}
        onClose={() => {
          const ref = createdBooking?.booking_ref;
          setCreatedBooking(null);
          void softRefresh(queryClient, "PAYMENT_MUTATION");
          navigate(ref ? `/my-plans?booked=${encodeURIComponent(ref)}` : "/my-plans");
        }}
      />

      <PaymentReceiptModal
        bookingId={receiptBookingId}
        onClose={() => {
          const ref = receiptBookingRef;
          setReceiptBookingId(null);
          setReceiptBookingRef(null);
          navigate(ref ? `/my-plans?booked=${encodeURIComponent(ref)}` : "/my-plans");
        }}
      />
    </>
  );
}
