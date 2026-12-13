// src/features/admin/AdminCatalogPage.tsx
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { resolveDestinationImage } from "@/lib/destinationImages";
import { formatINR } from "@/lib/formatters";
import { FoodBadge } from "@/components/FoodBadge";
import { Portal } from "@/components/Portal";
import type {
  AdminCatalogSummaryResponse,
  CatalogPublishResponse,
  FoodOption,
  PaymentProvider,
} from "@/types";

const MONTHS = [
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

interface DraftItineraryRow {
  day: number;
  title: string;
  places: string;
  inn_name: string;
  meals: string;
}

type CatalogTab = "PACKAGES" | "DESTINATIONS" | "AGENCIES";

const INPUT_CLS =
  "min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none";

const SELECT_CLS =
  "min-h-10 w-full rounded-lg border border-control bg-input py-2 pl-3 pr-9 text-sm text-ink transition-colors duration-150 focus:border-accent focus:outline-none";

const LABEL_CLS = "block text-xs font-medium text-ink-secondary";

function buildDefaultDays(count: number): DraftItineraryRow[] {
  return Array.from({ length: count }, (_, idx) => ({
    day: idx + 1,
    title:
      idx === 0
        ? "Arrival & Check-in"
        : idx === count - 1
          ? "Morning Leisure & Departure"
          : `Day ${idx + 1} Sightseeing`,
    places: "",
    inn_name: idx === count - 1 ? "Departure Transfer" : "",
    meals: idx === 0 ? "Dinner" : idx === count - 1 ? "Breakfast" : "Breakfast & Dinner",
  }));
}

export function AdminCatalogPage() {
  const queryClient = useQueryClient();

  const [showComposer, setShowComposer] = useState(false);
  const [activeTab, setActiveTab] = useState<CatalogTab>("PACKAGES");
  const [search, setSearch] = useState("");
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [inviteModal, setInviteModal] = useState<{
    agencyName: string;
    destinationName: string;
    email: string;
    temporary_password: string;
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Destination fields
  const [destMode, setDestMode] = useState<"EXISTING" | "NEW">("EXISTING");
  const [destSearch, setDestSearch] = useState("");
  const [selectedDestId, setSelectedDestId] = useState<number | null>(null);
  const [destName, setDestName] = useState("");
  const [destState, setDestState] = useState("");
  const [destSeason, setDestSeason] = useState("October - March");
  const [destTagline, setDestTagline] = useState("");
  const [destDescription, setDestDescription] = useState("");
  const [destImageUrl, setDestImageUrl] = useState("");
  const [uploadingDestImg, setUploadingDestImg] = useState(false);

  // Agency fields
  const [agencyMode, setAgencyMode] = useState<"EXISTING" | "NEW">("NEW");
  const [agencySearch, setAgencySearch] = useState("");
  const [selectedAgencyId, setSelectedAgencyId] = useState<number | null>(null);
  const [agencyName, setAgencyName] = useState("");
  const [agencyEmail, setAgencyEmail] = useState("");
  const [agencyPhone, setAgencyPhone] = useState("");
  const [agencyYears, setAgencyYears] = useState("4");
  const [agencyPassword, setAgencyPassword] = useState("");
  const [agencyPaymentProvider, setAgencyPaymentProvider] =
    useState<PaymentProvider>("DIRECT_UPI_GPAY");
  const [agencyGpayPhone, setAgencyGpayPhone] = useState("");
  const [agencyUpiId, setAgencyUpiId] = useState("");
  const [agencyUpiDisplayName, setAgencyUpiDisplayName] = useState("");
  const [agencyRazorpayAccountId, setAgencyRazorpayAccountId] = useState("");
  const [agencyRazorpayKeyId, setAgencyRazorpayKeyId] = useState("");

  // Package & Itinerary fields
  const [pkgTitle, setPkgTitle] = useState("");
  const [pkgDays, setPkgDays] = useState(5);
  const [pkgBasePrice, setPkgBasePrice] = useState("24500");
  const [pkgFood, setPkgFood] = useState<FoodOption>("BOTH");
  const [pkgNonVegSurcharge, setPkgNonVegSurcharge] = useState("1500");
  const [pkgMonths, setPkgMonths] = useState<string[]>([
    "October",
    "November",
    "December",
    "January",
    "February",
  ]);
  const [pkgInns, setPkgInns] = useState("");
  const [pkgHighlights, setPkgHighlights] = useState("");
  const [pkgImageUrl, setPkgImageUrl] = useState("");
  const [uploadingPkgImg, setUploadingPkgImg] = useState(false);
  const [itinerary, setItinerary] = useState<DraftItineraryRow[]>(() => buildDefaultDays(5));

  const pkgNights = Math.max(4, pkgDays - 1);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && inviteModal) setInviteModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inviteModal]);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["admin-catalog-summary"],
    queryFn: async () => {
      const res = await api.get<AdminCatalogSummaryResponse>("/admin/catalog/summary/");
      return res.data;
    },
  });

  const destinations = useMemo(() => data?.destinations ?? [], [data?.destinations]);
  const agencies = useMemo(() => data?.agencies ?? [], [data?.agencies]);
  const packages = useMemo(() => data?.packages ?? [], [data?.packages]);

  // Same-(agency, destination) occupied months lock
  const occupiedMonthsMap = useMemo(() => {
    const map = new Map<string, string>();
    if (
      destMode !== "EXISTING" ||
      agencyMode !== "EXISTING" ||
      !selectedDestId ||
      !selectedAgencyId
    ) {
      return map;
    }
    for (const p of packages) {
      if (p.is_active && p.destination_id === selectedDestId && p.agency.id === selectedAgencyId) {
        for (const m of p.available_months) {
          map.set(m, p.title);
        }
      }
    }
    return map;
  }, [destMode, agencyMode, selectedDestId, selectedAgencyId, packages]);

  const effectivePkgMonths = useMemo(
    () => pkgMonths.filter((m) => !occupiedMonthsMap.has(m)),
    [pkgMonths, occupiedMonthsMap]
  );

  const filteredDestOptions = useMemo(() => {
    const q = destSearch.trim().toLowerCase();
    if (!q) return destinations;
    return destinations.filter(
      (d) => d.name.toLowerCase().includes(q) || d.state.toLowerCase().includes(q)
    );
  }, [destinations, destSearch]);

  const filteredAgencyOptions = useMemo(() => {
    const q = agencySearch.trim().toLowerCase();
    if (!q) return agencies;
    return agencies.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.contact_email.toLowerCase().includes(q) ||
        (a.destination_name || "").toLowerCase().includes(q)
    );
  }, [agencies, agencySearch]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-catalog-summary"] });
    queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    queryClient.invalidateQueries({ queryKey: ["destinations"] });
    queryClient.invalidateQueries({ queryKey: ["destination-packages"] });
    queryClient.invalidateQueries({ queryKey: ["packages"] });
  };

  const resetComposer = () => {
    setDestMode(destinations.length > 0 ? "EXISTING" : "NEW");
    setSelectedDestId(null);
    setDestSearch("");
    setDestName("");
    setDestState("");
    setDestSeason("October - March");
    setDestTagline("");
    setDestDescription("");
    setDestImageUrl("");

    setAgencyMode("NEW");
    setSelectedAgencyId(null);
    setAgencySearch("");
    setAgencyName("");
    setAgencyEmail("");
    setAgencyPhone("");
    setAgencyYears("4");
    setAgencyPassword("");
    setAgencyPaymentProvider("DIRECT_UPI_GPAY");
    setAgencyGpayPhone("");
    setAgencyUpiId("");
    setAgencyUpiDisplayName("");
    setAgencyRazorpayAccountId("");
    setAgencyRazorpayKeyId("");

    setPkgTitle("");
    setPkgDays(5);
    setPkgBasePrice("24500");
    setPkgFood("BOTH");
    setPkgNonVegSurcharge("1500");
    setPkgMonths(["October", "November", "December", "January", "February"]);
    setPkgInns("");
    setPkgHighlights("");
    setPkgImageUrl("");
    setItinerary(buildDefaultDays(5));
  };

  const handleDaysChange = (nextDaysRaw: string) => {
    const parsed = Math.min(21, Math.max(5, Number(nextDaysRaw) || 5));
    setPkgDays(parsed);
    setItinerary((prev) => {
      if (parsed === prev.length) return prev;
      if (parsed < prev.length) return prev.slice(0, parsed);
      const extras = Array.from({ length: parsed - prev.length }, (_, i) => ({
        day: prev.length + i + 1,
        title: `Day ${prev.length + i + 1} Sightseeing`,
        places: "",
        inn_name: "",
        meals: "Breakfast & Dinner",
      }));
      return [...prev, ...extras];
    });
  };

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    target: "dest" | "pkg"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const setBusy = target === "dest" ? setUploadingDestImg : setUploadingPkgImg;
    setBusy(true);
    setBanner(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post<{ image_url: string }>("/admin/upload-image/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (target === "dest") setDestImageUrl(res.data.image_url);
      else setPkgImageUrl(res.data.image_url);
    } catch (err) {
      setBanner({ type: "err", text: extractApiError(err, "Image upload failed.") });
    } finally {
      setBusy(false);
    }
  };

  const publishMutation = useMutation({
    mutationFn: async () => {
      const destinationPayload =
        destMode === "EXISTING"
          ? { id: selectedDestId }
          : {
              name: destName.trim(),
              state: destState.trim(),
              best_season: destSeason.trim(),
              tagline: destTagline.trim(),
              description: destDescription.trim(),
              image_url: destImageUrl.trim(),
            };

      const agencyPayload =
        agencyMode === "EXISTING"
          ? { id: selectedAgencyId }
          : {
              name: agencyName.trim(),
              contact_email: agencyEmail.trim().toLowerCase(),
              phone: agencyPhone.trim(),
              years_operating: Number(agencyYears) || 1,
              password: agencyPassword.trim() || undefined,
              preferred_payment_provider: agencyPaymentProvider,
              gpay_phone: agencyGpayPhone.trim() || agencyPhone.trim(),
              upi_id: agencyUpiId.trim(),
              upi_display_name: agencyUpiDisplayName.trim() || agencyName.trim(),
              razorpay_account_id: agencyRazorpayAccountId.trim(),
              razorpay_key_id: agencyRazorpayKeyId.trim(),
            };

      const packagePayload = {
        title: pkgTitle.trim(),
        days: pkgDays,
        nights: pkgNights,
        base_price_per_person: pkgBasePrice,
        food_options: pkgFood,
        non_veg_surcharge_per_person: pkgFood === "VEG" ? "0" : pkgNonVegSurcharge || "0",
        available_months: effectivePkgMonths,
        inns_summary: pkgInns.trim(),
        highlights: pkgHighlights
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        image_url: pkgImageUrl.trim(),
        itinerary_days: itinerary.map((row, idx) => ({
          day: idx + 1,
          title: row.title.trim() || `Day ${idx + 1}`,
          places_visited: row.places
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean),
          inn_name: row.inn_name.trim(),
          meals: row.meals.trim(),
        })),
      };

      const res = await api.post<CatalogPublishResponse>("/admin/catalog/publish/", {
        destination: destinationPayload,
        agency: agencyPayload,
        package: packagePayload,
      });
      return res.data;
    },
    onSuccess: (res) => {
      setBanner({ type: "ok", text: res.detail });
      if (res.generated_credentials) {
        setInviteModal({
          agencyName: res.agency.name,
          destinationName: res.destination.name,
          email: res.generated_credentials.email,
          temporary_password: res.generated_credentials.temporary_password,
        });
        setCopiedInvite(false);
      }
      resetComposer();
      setShowComposer(false);
      invalidateAll();
    },
    onError: (err) => {
      setBanner({ type: "err", text: extractApiError(err, "Could not publish listing.") });
    },
  });

  const togglePackageMutation = useMutation({
    mutationFn: async (pkgId: number) => {
      await api.patch(`/admin/packages/${pkgId}/toggle/`);
    },
    onSuccess: () => {
      setBanner(null);
      invalidateAll();
    },
    onError: (err) => {
      setBanner({ type: "err", text: extractApiError(err, "Could not update plan status.") });
    },
  });

  const toggleDestMutation = useMutation({
    mutationFn: async (destId: number) => {
      await api.patch(`/admin/destinations/${destId}/toggle/`);
    },
    onSuccess: invalidateAll,
  });

  const handlePublishSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (destMode === "EXISTING" && !selectedDestId) {
      setBanner({
        type: "err",
        text: "Select an existing destination or switch to Create new.",
      });
      return;
    }
    if (agencyMode === "EXISTING" && !selectedAgencyId) {
      setBanner({
        type: "err",
        text: "Select an existing agency or switch to Register new.",
      });
      return;
    }
    if (effectivePkgMonths.length === 0) {
      setBanner({ type: "err", text: "Select at least one open departure month." });
      return;
    }
    publishMutation.mutate();
  };

  const toggleMonth = (month: string) => {
    if (occupiedMonthsMap.has(month)) return;
    setPkgMonths((prev) => {
      const cleaned = prev.filter((m) => !occupiedMonthsMap.has(m));
      return cleaned.includes(month)
        ? cleaned.filter((m) => m !== month)
        : [...cleaned, month];
    });
  };

  const updateItineraryRow = (idx: number, field: keyof DraftItineraryRow, value: string) => {
    setItinerary((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const removeItineraryRow = (idx: number) => {
    if (itinerary.length <= 5) return;
    setItinerary((prev) => {
      const next = prev.filter((_, i) => i !== idx).map((row, i) => ({ ...row, day: i + 1 }));
      setPkgDays(next.length);
      return next;
    });
  };

  const addItineraryRow = () => {
    setItinerary((prev) => {
      const next = [
        ...prev,
        {
          day: prev.length + 1,
          title: `Day ${prev.length + 1} Sightseeing`,
          places: "",
          inn_name: "",
          meals: "Breakfast & Dinner",
        },
      ];
      setPkgDays(next.length);
      return next;
    });
  };

  const copyInviteText = async () => {
    if (!inviteModal) return;
    const text = [
      `BharatYatra Agency Portal Access (${inviteModal.agencyName})`,
      `Sign In URL: ${window.location.origin}/login (Agency tab)`,
      `Email: ${inviteModal.email}`,
      `Temporary Password: ${inviteModal.temporary_password}`,
      `Published Destination: ${inviteModal.destinationName}`,
      `Please update your password after signing in from your account menu.`,
    ].join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2500);
  };

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return packages;
    return packages.filter((p) =>
      `${p.title} ${p.destination_name} ${p.agency.name} ${p.inns_summary}`
        .toLowerCase()
        .includes(q)
    );
  }, [packages, search]);

  const filteredDestinations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return destinations;
    return destinations.filter((d) =>
      `${d.name} ${d.state} ${d.tagline}`.toLowerCase().includes(q)
    );
  }, [destinations, search]);

  const filteredAgencies = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return agencies;
    return agencies.filter((a) =>
      `${a.name} ${a.contact_email} ${a.destination_name || ""}`.toLowerCase().includes(q)
    );
  }, [agencies, search]);

  const selectedAgencyObj = agencies.find((a) => a.id === selectedAgencyId);
  const selectedDestObj = destinations.find((d) => d.id === selectedDestId);

  const segmentBtnClass = (active: boolean) =>
    `min-h-8 rounded-md px-3 py-1 text-xs font-medium transition-colors duration-150 disabled:opacity-40 ${
      active ? "bg-elevated text-ink ring-1 ring-line" : "text-ink-secondary hover:text-ink"
    }`;

  return (
    <div className="animate-editorial-enter space-y-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            Catalog &amp; Onboarding
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Publish destinations, agency accounts, and seasonal itineraries.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-control bg-card px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-ink-muted ${isFetching ? "animate-spin" : ""}`}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!showComposer) resetComposer();
              setShowComposer((open) => !open);
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
          >
            {showComposer ? (
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{showComposer ? "Close composer" : "Publish listing"}</span>
          </button>
        </div>
      </header>

      {/* Feedback Banner */}
      {banner && (
        <div
          role={banner.type === "err" ? "alert" : "status"}
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === "ok"
              ? "border-emerald-700/25 bg-emerald-50/80 text-emerald-800 dark:border-emerald-400/25 dark:bg-[#192821] dark:text-emerald-300"
              : "border-red-700/25 bg-red-50/80 text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.type === "ok" && (
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            )}
            {banner.text}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* UNIFIED LISTING COMPOSER */}
      {showComposer && (
        <form
          onSubmit={handlePublishSubmit}
          className="overflow-hidden rounded-2xl border border-line bg-card divide-y divide-line"
        >
          <div className="px-6 py-5">
            <h2 className="font-display text-2xl font-normal tracking-tight text-ink">
              Listing Composer
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Attach a new seasonal plan to an existing place and operator, or create them
              together.
            </p>
          </div>

          {/* 1. DESTINATION */}
          <section className="space-y-4 p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h3 className="text-sm font-medium text-ink">1. Destination</h3>

              <div className="inline-flex rounded-lg border border-line bg-well p-1">
                <button
                  type="button"
                  onClick={() => setDestMode("EXISTING")}
                  disabled={destinations.length === 0}
                  className={segmentBtnClass(destMode === "EXISTING")}
                >
                  Existing ({destinations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDestMode("NEW")}
                  className={segmentBtnClass(destMode === "NEW")}
                >
                  Create new
                </button>
              </div>
            </div>

            {destMode === "EXISTING" ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={destSearch}
                    onChange={(e) => setDestSearch(e.target.value)}
                    placeholder="Filter destinations"
                    className={`${INPUT_CLS} pl-9`}
                  />
                </div>

                <div className="grid max-h-52 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                  {filteredDestOptions.map((d) => {
                    const selected = selectedDestId === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSelectedDestId(d.id)}
                        className={`flex flex-col rounded-lg border p-3 text-left transition-colors duration-150 ${
                          selected
                            ? "border-accent bg-elevated ring-1 ring-accent"
                            : "border-line bg-subtle/60 hover:border-control hover:bg-card"
                        }`}
                      >
                        <span className="text-sm font-medium text-ink">{d.name}</span>
                        <span className="text-xs text-ink-muted">{d.state}</span>
                        <span className="mt-1 font-mono text-xs tabular-nums text-accent-link">
                          {d.agency_count} agencies · {d.package_count ?? d.agency_count} plans
                        </span>
                      </button>
                    );
                  })}
                  {filteredDestOptions.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDestName(destSearch.trim());
                        setDestMode("NEW");
                      }}
                      className="rounded-lg border border-dashed border-control bg-card p-3 text-left text-xs font-medium text-accent-link"
                    >
                      + Create &quot;{destSearch.trim()}&quot;
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className={LABEL_CLS}>Destination name *</label>
                  <input
                    type="text"
                    required
                    value={destName}
                    onChange={(e) => setDestName(e.target.value)}
                    placeholder="e.g., Nagaland"
                    className={`${INPUT_CLS} mt-1.5`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>State / region *</label>
                  <input
                    type="text"
                    required
                    value={destState}
                    onChange={(e) => setDestState(e.target.value)}
                    placeholder="e.g., Nagaland, Northeast India"
                    className={`${INPUT_CLS} mt-1.5`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Best season</label>
                  <input
                    type="text"
                    value={destSeason}
                    onChange={(e) => setDestSeason(e.target.value)}
                    placeholder="October - May"
                    className={`${INPUT_CLS} mt-1.5`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLS}>Short tagline</label>
                  <input
                    type="text"
                    value={destTagline}
                    onChange={(e) => setDestTagline(e.target.value)}
                    placeholder="Kohima ridges, Dzukou Valley, and heritage villages"
                    className={`${INPUT_CLS} mt-1.5`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Cover photo</label>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-control bg-card px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle">
                      <ImagePlus className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                      {uploadingDestImg ? "Uploading..." : "Upload image"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload(e, "dest")}
                      />
                    </label>
                    {destImageUrl && (
                      <span className="font-mono text-xs text-emerald-700 dark:text-emerald-300">
                        Uploaded
                      </span>
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={LABEL_CLS}>Description</label>
                  <textarea
                    rows={2}
                    value={destDescription}
                    onChange={(e) => setDestDescription(e.target.value)}
                    placeholder="Key highlights, terrain, and access hubs"
                    className={`${INPUT_CLS} mt-1.5`}
                  />
                </div>
              </div>
            )}
          </section>

          {/* 2. TRAVEL AGENCY */}
          <section className="space-y-4 p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h3 className="text-sm font-medium text-ink">2. Travel Agency Operator</h3>

              <div className="inline-flex rounded-lg border border-line bg-well p-1">
                <button
                  type="button"
                  onClick={() => setAgencyMode("EXISTING")}
                  disabled={agencies.length === 0}
                  className={segmentBtnClass(agencyMode === "EXISTING")}
                >
                  Existing ({agencies.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAgencyMode("NEW")}
                  className={segmentBtnClass(agencyMode === "NEW")}
                >
                  Register new
                </button>
              </div>
            </div>

            {agencyMode === "EXISTING" ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={agencySearch}
                    onChange={(e) => setAgencySearch(e.target.value)}
                    placeholder="Filter agencies by name or email"
                    className={`${INPUT_CLS} pl-9`}
                  />
                </div>
                <div className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                  {filteredAgencyOptions.map((ag) => {
                    const selected = selectedAgencyId === ag.id;
                    return (
                      <button
                        key={ag.id}
                        type="button"
                        onClick={() => setSelectedAgencyId(ag.id)}
                        className={`flex flex-col rounded-lg border p-3 text-left transition-colors duration-150 ${
                          selected
                            ? "border-accent bg-elevated ring-1 ring-accent"
                            : "border-line bg-subtle/60 hover:border-control hover:bg-card"
                        }`}
                      >
                        <span className="text-sm font-medium text-ink">{ag.name}</span>
                        <span className="truncate font-mono text-xs text-ink-muted">
                          {ag.contact_email}
                        </span>
                        <span className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
                          {ag.packages_count ?? 0} plans · {ag.years_operating ?? 1} yrs
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className={LABEL_CLS}>Agency name *</label>
                    <input
                      type="text"
                      required
                      value={agencyName}
                      onChange={(e) => setAgencyName(e.target.value)}
                      placeholder="Hornbill Valley Expeditions"
                      className={`${INPUT_CLS} mt-1.5`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Login email *</label>
                    <input
                      type="email"
                      required
                      value={agencyEmail}
                      onChange={(e) => setAgencyEmail(e.target.value)}
                      placeholder="ops@hornbillvalley.in"
                      className={`${INPUT_CLS} mt-1.5`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Phone number *</label>
                    <input
                      type="tel"
                      required
                      value={agencyPhone}
                      onChange={(e) => setAgencyPhone(e.target.value)}
                      placeholder="+91 98300 00000"
                      className={`${INPUT_CLS} mt-1.5`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Years operating</label>
                    <input
                      type="number"
                      min={1}
                      max={80}
                      value={agencyYears}
                      onChange={(e) => setAgencyYears(e.target.value)}
                      className={`${INPUT_CLS} mt-1.5 font-mono tabular-nums`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLS}>
                      Initial password (leave empty to auto-generate)
                    </label>
                    <input
                      type="text"
                      minLength={8}
                      value={agencyPassword}
                      onChange={(e) => setAgencyPassword(e.target.value)}
                      placeholder="Auto-generated 14-char password if blank"
                      className={`${INPUT_CLS} mt-1.5 font-mono`}
                    />
                  </div>
                </div>

                {/* Agency Payment & Payout Information */}
                <div className="space-y-3.5 rounded-xl border border-line bg-subtle/40 p-4">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-medium text-ink">
                        Payment &amp; Settlement Details (Google Pay / Razorpay)
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Used directly on tourist checkout for UPI transfers and future gateway
                        splits.
                      </p>
                    </div>
                    <div className="inline-flex rounded-lg border border-line bg-well p-1">
                      <button
                        type="button"
                        onClick={() => setAgencyPaymentProvider("DIRECT_UPI_GPAY")}
                        className={segmentBtnClass(agencyPaymentProvider === "DIRECT_UPI_GPAY")}
                      >
                        Google Pay / UPI
                      </button>
                      <button
                        type="button"
                        onClick={() => setAgencyPaymentProvider("RAZORPAY")}
                        className={segmentBtnClass(agencyPaymentProvider === "RAZORPAY")}
                      >
                        Razorpay
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className={LABEL_CLS}>Google Pay mobile number</label>
                      <input
                        type="tel"
                        value={agencyGpayPhone}
                        onChange={(e) => setAgencyGpayPhone(e.target.value)}
                        placeholder="Defaults to agency phone if blank"
                        className={`${INPUT_CLS} mt-1.5 font-mono tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>UPI ID / VPA (enables QR code)</label>
                      <input
                        type="text"
                        value={agencyUpiId}
                        onChange={(e) => setAgencyUpiId(e.target.value)}
                        placeholder="e.g., hornbilltours@okicici"
                        className={`${INPUT_CLS} mt-1.5 font-mono`}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Verified UPI payee name</label>
                      <input
                        type="text"
                        value={agencyUpiDisplayName}
                        onChange={(e) => setAgencyUpiDisplayName(e.target.value)}
                        placeholder="Defaults to agency name"
                        className={`${INPUT_CLS} mt-1.5`}
                      />
                    </div>
                    {agencyPaymentProvider === "RAZORPAY" && (
                      <>
                        <div>
                          <label className={LABEL_CLS}>Razorpay Account ID (Route)</label>
                          <input
                            type="text"
                            value={agencyRazorpayAccountId}
                            onChange={(e) => setAgencyRazorpayAccountId(e.target.value)}
                            placeholder="acc_..."
                            className={`${INPUT_CLS} mt-1.5 font-mono`}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLS}>Razorpay Key ID (optional)</label>
                          <input
                            type="text"
                            value={agencyRazorpayKeyId}
                            onChange={(e) => setAgencyRazorpayKeyId(e.target.value)}
                            placeholder="rzp_live_..."
                            className={`${INPUT_CLS} mt-1.5 font-mono`}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 3. PLAN PRICING & TIMELINE */}
          <section className="space-y-5 p-6">
            <h3 className="text-sm font-medium text-ink">3. Plan Details &amp; Departure Months</h3>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className={LABEL_CLS}>Plan title *</label>
                <input
                  type="text"
                  required
                  value={pkgTitle}
                  onChange={(e) => setPkgTitle(e.target.value)}
                  placeholder="Kohima, Khonoma & Dzukou Valley Circuit"
                  className={`${INPUT_CLS} mt-1.5`}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Days (min 5) *</label>
                <input
                  type="number"
                  required
                  min={5}
                  max={21}
                  value={pkgDays}
                  onChange={(e) => handleDaysChange(e.target.value)}
                  className={`${INPUT_CLS} mt-1.5 font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Nights</label>
                <input
                  type="number"
                  readOnly
                  value={pkgNights}
                  className={`${INPUT_CLS} mt-1.5 font-mono tabular-nums opacity-70`}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Base price / person (INR) *</label>
                <input
                  type="number"
                  required
                  min={1000}
                  step="100"
                  value={pkgBasePrice}
                  onChange={(e) => setPkgBasePrice(e.target.value)}
                  className={`${INPUT_CLS} mt-1.5 font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Meal option *</label>
                <select
                  value={pkgFood}
                  onChange={(e) => setPkgFood(e.target.value as FoodOption)}
                  className={`${SELECT_CLS} mt-1.5`}
                >
                  <option value="BOTH">Veg &amp; Non-Veg</option>
                  <option value="VEG">Pure Veg Only</option>
                  <option value="NON_VEG">Non-Veg</option>
                </select>
              </div>

              <div>
                <label className={LABEL_CLS}>Non-veg surcharge (INR)</label>
                <input
                  type="number"
                  min={0}
                  step="100"
                  disabled={pkgFood === "VEG"}
                  value={pkgFood === "VEG" ? "0" : pkgNonVegSurcharge}
                  onChange={(e) => setPkgNonVegSurcharge(e.target.value)}
                  className={`${INPUT_CLS} mt-1.5 font-mono tabular-nums disabled:opacity-50`}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Plan photo (optional)</label>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-control bg-card px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle">
                    <ImagePlus className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                    {uploadingPkgImg ? "Uploading..." : "Upload photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, "pkg")}
                    />
                  </label>
                  {pkgImageUrl && (
                    <span className="font-mono text-xs text-emerald-700 dark:text-emerald-300">
                      Uploaded
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Departure Months & Same-Destination Lock */}
            <div className="space-y-2.5">
              <label className={LABEL_CLS}>Available departure months *</label>

              {occupiedMonthsMap.size > 0 && selectedAgencyObj && selectedDestObj && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-700/20 bg-amber-50/75 px-3 py-2 text-xs text-amber-900 dark:border-amber-400/20 dark:bg-[#2A2316] dark:text-amber-200">
                  <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  <span>
                    <strong className="font-medium">{selectedAgencyObj.name}</strong> already runs a
                    live plan in <strong className="font-medium">{selectedDestObj.name}</strong>{" "}
                    during locked months. Pick from open months below.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {MONTHS.map((m) => {
                  const occupiedBy = occupiedMonthsMap.get(m);
                  const active = effectivePkgMonths.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={Boolean(occupiedBy)}
                      title={occupiedBy ? `Occupied by "${occupiedBy}"` : m}
                      onClick={() => toggleMonth(m)}
                      className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                        occupiedBy
                          ? "cursor-not-allowed border-line bg-canvas text-ink-muted line-through opacity-50"
                          : active
                            ? "border-accent bg-accent text-accent-ink"
                            : "border-line bg-card text-ink-secondary hover:border-control hover:text-ink"
                      }`}
                    >
                      {m.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLS}>Stays / inns summary *</label>
                <input
                  type="text"
                  required
                  value={pkgInns}
                  onChange={(e) => setPkgInns(e.target.value)}
                  placeholder="Kohima Ridge Homestay · Khonoma Eco Lodge"
                  className={`${INPUT_CLS} mt-1.5`}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Key highlights (one per line)</label>
                <textarea
                  rows={3}
                  value={pkgHighlights}
                  onChange={(e) => setPkgHighlights(e.target.value)}
                  placeholder={
                    "Guided Dzukou Valley trek\nKisama Heritage Village & War Cemetery\nILP permit assistance"
                  }
                  className={`${INPUT_CLS} mt-1.5`}
                />
              </div>
            </div>
          </section>

          {/* 4. ITINERARY DAYS */}
          <section className="space-y-3 p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-ink">
                4. Day-by-Day Itinerary (
                <span className="font-mono tabular-nums">
                  {itinerary.length}D / {pkgNights}N
                </span>
                )
              </h3>
              <button
                type="button"
                onClick={addItineraryRow}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-control bg-card px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
              >
                <Plus className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} />
                <span>Add day</span>
              </button>
            </div>

            <div className="divide-y divide-line border-t border-line">
              {itinerary.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 items-center gap-2.5 py-3 sm:grid-cols-12"
                >
                  <div className="flex items-center justify-between sm:col-span-1">
                    <span className="font-mono text-xs font-medium tabular-nums text-ink-muted">
                      D{String(idx + 1).padStart(2, "0")}
                    </span>
                    {itinerary.length > 5 && (
                      <button
                        type="button"
                        onClick={() => removeItineraryRow(idx)}
                        aria-label={`Remove day ${idx + 1}`}
                        className="rounded p-1 text-ink-muted hover:text-red-600 sm:hidden"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={row.title}
                    onChange={(e) => updateItineraryRow(idx, "title", e.target.value)}
                    placeholder="Day title"
                    className={`${INPUT_CLS} sm:col-span-3`}
                  />
                  <input
                    type="text"
                    value={row.places}
                    onChange={(e) => updateItineraryRow(idx, "places", e.target.value)}
                    placeholder="Places (comma separated)"
                    className={`${INPUT_CLS} sm:col-span-3`}
                  />
                  <input
                    type="text"
                    value={row.inn_name}
                    onChange={(e) => updateItineraryRow(idx, "inn_name", e.target.value)}
                    placeholder="Stay / inn"
                    className={`${INPUT_CLS} sm:col-span-2`}
                  />
                  <input
                    type="text"
                    value={row.meals}
                    onChange={(e) => updateItineraryRow(idx, "meals", e.target.value)}
                    placeholder="Meals"
                    className={`${INPUT_CLS} sm:col-span-2`}
                  />
                  <div className="hidden items-center justify-end sm:col-span-1 sm:flex">
                    {itinerary.length > 5 && (
                      <button
                        type="button"
                        onClick={() => removeItineraryRow(idx)}
                        aria-label={`Remove day ${idx + 1}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-col-reverse gap-2 bg-subtle/40 px-6 py-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="min-h-10 rounded-lg border border-control bg-card px-4 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={publishMutation.isPending}
              className="min-h-10 rounded-lg bg-accent px-5 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
            >
              {publishMutation.isPending ? "Publishing..." : "Publish listing"}
            </button>
          </div>
        </form>
      )}

      {/* DIRECTORY FILTER BAR */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div
          role="tablist"
          aria-label="Catalog views"
          className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-well p-1"
        >
          {(
            [
              ["PACKAGES", "Plans", packages.length],
              ["DESTINATIONS", "Destinations", destinations.length],
              ["AGENCIES", "Agencies", agencies.length],
            ] as [CatalogTab, string, number][]
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => setActiveTab(key)}
              className={`min-h-9 shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                activeTab === key
                  ? "bg-elevated text-ink ring-1 ring-line"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {label}{" "}
              <span className="ml-1 font-mono tabular-nums text-ink-muted">{count}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search catalog"
            placeholder="Search plans, places, agencies"
            className="min-h-10 w-full rounded-lg border border-line bg-input py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-700/25 bg-red-50/80 p-4 text-sm text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
        >
          {extractApiError(error, "Could not load catalog summary.")}
        </div>
      )}

      {/* DIRECTORY LEDGER */}
      <div className="overflow-hidden rounded-2xl border border-line bg-card">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-subtle" />
            ))}
          </div>
        ) : activeTab === "PACKAGES" ? (
          filteredPackages.length === 0 ? (
            <div className="p-10 text-center text-sm text-ink-muted">No matching tour plans.</div>
          ) : (
            <>
              <div className="divide-y divide-line lg:hidden">
                {filteredPackages.map((p) => (
                  <div key={p.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-ink">{p.title}</p>
                        <p className="text-xs text-ink-muted">
                          {p.destination_name} · {p.agency.name}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePackageMutation.mutate(p.id)}
                        className={`min-h-8 shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                          p.is_active
                            ? "border border-emerald-700/20 bg-emerald-50/75 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300"
                            : "border border-line bg-subtle text-ink-muted"
                        }`}
                      >
                        {p.is_active ? "Live" : "Paused"}
                      </button>
                    </div>
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      {p.available_months.map((m) => m.slice(0, 3)).join(", ")}
                    </p>
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums text-ink-secondary">
                          {p.days}D / {p.nights}N
                        </span>
                        <FoodBadge value={p.food_options} />
                      </div>
                      <span className="font-mono font-medium tabular-nums text-ink">
                        {formatINR(p.base_price_per_person)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-subtle/60 text-xs font-medium text-ink-secondary">
                    <tr>
                      <th className="px-5 py-3">Plan &amp; destination</th>
                      <th className="px-4 py-3">Agency</th>
                      <th className="px-4 py-3">Timeline / meal</th>
                      <th className="px-4 py-3 text-right">Per person</th>
                      <th className="px-5 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredPackages.map((p) => (
                      <tr key={p.id} className="transition-colors duration-150 hover:bg-subtle/60">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-ink">{p.title}</p>
                          <p className="text-xs text-ink-muted">{p.destination_name}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-ink">{p.agency.name}</p>
                          <p className="font-mono text-xs text-ink-muted">
                            {p.agency.contact_email}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs tabular-nums text-ink-secondary">
                              {p.days}D / {p.nights}N
                            </span>
                            <FoodBadge value={p.food_options} />
                          </div>
                          <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
                            {p.available_months.map((m) => m.slice(0, 3)).join(", ")}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-medium tabular-nums text-ink">
                          {formatINR(p.base_price_per_person)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => togglePackageMutation.mutate(p.id)}
                            className={`min-h-8 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                              p.is_active
                                ? "border border-emerald-700/20 bg-emerald-50/75 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300"
                                : "border border-line bg-subtle text-ink-muted"
                            }`}
                          >
                            {p.is_active ? "Live" : "Paused"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : activeTab === "DESTINATIONS" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle/60 text-xs font-medium text-ink-secondary">
                <tr>
                  <th className="px-5 py-3">Destination</th>
                  <th className="px-4 py-3">Best season</th>
                  <th className="px-4 py-3">Inventory</th>
                  <th className="px-4 py-3 text-right">Lowest rate</th>
                  <th className="px-5 py-3 text-right">Visibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredDestinations.map((d) => (
                  <tr key={d.id} className="transition-colors duration-150 hover:bg-subtle/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveDestinationImage(d)}
                          alt={d.name}
                          className="h-10 w-14 shrink-0 rounded-lg bg-subtle object-cover"
                          loading="lazy"
                        />
                        <div>
                          <p className="font-medium text-ink">{d.name}</p>
                          <p className="text-xs text-ink-muted">{d.state}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">{d.best_season}</td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-ink">
                      {d.agency_count} agencies · {d.package_count ?? d.agency_count} plans
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-ink">
                      {d.min_price ? formatINR(d.min_price) : "No plans"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleDestMutation.mutate(d.id)}
                        className={`min-h-8 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                          d.is_active
                            ? "border border-emerald-700/20 bg-emerald-50/75 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300"
                            : "border border-line bg-subtle text-ink-muted"
                        }`}
                      >
                        {d.is_active ? "Active" : "Hidden"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle/60 text-xs font-medium text-ink-secondary">
                <tr>
                  <th className="px-5 py-3">Agency</th>
                  <th className="px-4 py-3">Login &amp; phone</th>
                  <th className="px-4 py-3">Payment / GPay</th>
                  <th className="px-4 py-3">Experience</th>
                  <th className="px-4 py-3 text-right">Plans</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredAgencies.map((a) => (
                  <tr key={a.id} className="transition-colors duration-150 hover:bg-subtle/60">
                    <td className="px-5 py-3.5 font-medium text-ink">{a.name}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-mono text-xs text-ink-secondary">{a.contact_email}</p>
                      <p className="font-mono text-xs tabular-nums text-ink-muted">{a.phone}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      {a.upi_id ? (
                        <>
                          <p className="font-mono text-xs text-ink">{a.upi_id}</p>
                          <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                            GPay: {a.effective_gpay_phone || a.phone}
                          </p>
                        </>
                      ) : (
                        <p className="font-mono text-xs tabular-nums text-ink-muted">
                          GPay: {a.effective_gpay_phone || a.phone}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-ink-secondary">
                      {a.years_operating ?? 1} yrs
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-ink">
                      {a.packages_count ?? 0}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-xs font-medium ${
                          a.is_active
                            ? "border border-emerald-700/20 bg-emerald-50/75 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300"
                            : "border border-line bg-subtle text-ink-muted"
                        }`}
                      >
                        {a.is_active ? "Active" : "Paused"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ONE-TIME AGENCY CREDENTIALS MODAL */}
      {inviteModal && (
        <Portal>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-modal-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
            onClick={() => setInviteModal(null)}
          >
            <div
              className="w-full rounded-t-2xl border border-line bg-card p-6 shadow-xl sm:max-w-md sm:rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between border-b border-line pb-4">
                <div>
                  <h3
                    id="invite-modal-title"
                    className="font-display text-xl font-normal tracking-tight text-ink"
                  >
                    Agency account created
                  </h3>
                  <p className="mt-1 text-xs text-ink-muted">
                    Send these one-time credentials to {inviteModal.agencyName}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInviteModal(null)}
                  aria-label="Close credentials modal"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 space-y-2 rounded-xl bg-subtle p-4 font-mono text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Email</span>
                  <span className="font-medium text-ink">{inviteModal.email}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Password</span>
                  <span className="font-medium text-accent-link">
                    {inviteModal.temporary_password}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Destination</span>
                  <span className="text-ink">{inviteModal.destinationName}</span>
                </div>
              </div>

              <p className="mt-3 text-xs text-ink-muted">
                Shown once. Reset anytime from Directory if needed.
              </p>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setInviteModal(null)}
                  className="min-h-11 rounded-lg border border-control bg-card px-4 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle sm:min-h-10"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={copyInviteText}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover sm:min-h-10"
                >
                  {copiedInvite ? (
                    <Check className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <span>{copiedInvite ? "Copied invite" : "Copy invite"}</span>
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
