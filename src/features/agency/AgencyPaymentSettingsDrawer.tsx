// src/features/agency/AgencyPaymentSettingsDrawer.tsx
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Smartphone, X } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { Portal } from "@/components/Portal";
import type { AgencyPaymentProfile, PaymentProvider } from "@/types";

interface AgencyPaymentSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function AgencyPaymentSettingsDrawer({
  open,
  onClose,
}: AgencyPaymentSettingsDrawerProps) {
  if (!open) return null;

  return <AgencyPaymentSettingsDrawerContent onClose={onClose} />;
}

function AgencyPaymentSettingsDrawerContent({
  onClose,
}: {
  onClose: () => void;
}) {
  const {
    data: profile,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["agency-payment-settings"],
    queryFn: async () => {
      const res = await api.get<AgencyPaymentProfile>("/agency/payment-settings/");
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

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex justify-end bg-black/50"
        onClick={onClose}
      >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="agency-payment-settings-title"
        className="flex h-full max-h-[100dvh] w-full max-w-lg flex-col border-l border-line bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-accent-link">Agency payouts</p>
            <h3
              id="agency-payment-settings-title"
              className="mt-0.5 font-display text-2xl font-normal text-ink"
            >
              Payment &amp; GPay Settings
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment settings"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {isLoading || !profile ? (
          <div className="flex flex-1 flex-col justify-between overflow-hidden">
            <div className="space-y-4 overflow-y-auto px-6 py-5">
              <div className="rounded-xl bg-subtle p-4 text-xs leading-relaxed text-ink-secondary">
                <p className="flex items-center gap-2 font-medium text-ink">
                  <Smartphone className="h-4 w-4 text-accent-link" strokeWidth={1.5} />
                  How tourists pay your agency
                </p>
                <p className="mt-1">
                  Tourists see your receiving Google Pay number and scannable UPI QR code right
                  after booking. Adding a UPI ID enables instant dynamic QR codes with exact
                  booking amounts and references.
                </p>
              </div>
              {isError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-red-700/25 bg-red-50/80 px-4 py-3 text-xs text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                >
                  <p>{extractApiError(error, "Could not load payment settings.")}</p>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="mt-2 inline-flex min-h-8 items-center rounded-md border border-control bg-card px-2.5 text-xs font-medium text-ink hover:bg-subtle"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="h-12 rounded-lg bg-subtle" />
                  <div className="h-12 rounded-lg bg-subtle" />
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-line bg-card px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 rounded-lg border border-control bg-card px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
              >
                Close
              </button>
              <button
                type="button"
                disabled
                className="min-h-10 rounded-lg bg-accent px-5 py-2 text-xs font-medium text-accent-ink opacity-50"
              >
                Save payment details
              </button>
            </div>
          </div>
        ) : (
          <AgencyPaymentSettingsForm profile={profile} onClose={onClose} />
        )}
      </div>
    </div>
    </Portal>
  );
}

function AgencyPaymentSettingsForm({
  profile,
  onClose,
}: {
  profile: AgencyPaymentProfile;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const [provider, setProvider] = useState<PaymentProvider>(
    () => profile.preferred_payment_provider || "DIRECT_UPI_GPAY"
  );
  const [gpayPhone, setGpayPhone] = useState(
    () => profile.gpay_phone || profile.effective_gpay_phone || ""
  );
  const [upiId, setUpiId] = useState(() => profile.upi_id || "");
  const [upiDisplayName, setUpiDisplayName] = useState(
    () => profile.upi_display_name || profile.effective_upi_name || ""
  );
  const [razorpayAccountId, setRazorpayAccountId] = useState(
    () => profile.razorpay_account_id || ""
  );
  const [razorpayKeyId, setRazorpayKeyId] = useState(
    () => profile.razorpay_key_id || ""
  );
  const [formError, setFormError] = useState("");
  const [savedBanner, setSavedBanner] = useState(false);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await api.patch<AgencyPaymentProfile>("/agency/payment-settings/", {
        preferred_payment_provider: provider,
        gpay_phone: gpayPhone.trim(),
        upi_id: upiId.trim(),
        upi_display_name: upiDisplayName.trim(),
        razorpay_account_id: razorpayAccountId.trim(),
        razorpay_key_id: razorpayKeyId.trim(),
      });
      return res.data;
    },
    onSuccess: (updated) => {
      setFormError("");
      setSavedBanner(true);
      queryClient.setQueryData(["agency-payment-settings"], updated);
      queryClient.invalidateQueries({ queryKey: ["agency-dashboard"] });
    },
    onError: (err) => {
      setSavedBanner(false);
      setFormError(extractApiError(err, "Could not save payment settings."));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSavedBanner(false);
    if (!gpayPhone.trim() && !upiId.trim()) {
      setFormError("Provide at least your Google Pay phone number or UPI ID.");
      return;
    }
    saveMutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <div className="rounded-xl bg-subtle p-4 text-xs leading-relaxed text-ink-secondary">
          <p className="flex items-center gap-2 font-medium text-ink">
            <Smartphone className="h-4 w-4 text-accent-link" strokeWidth={1.5} />
            How tourists pay your agency
          </p>
          <p className="mt-1">
            Tourists see your receiving Google Pay number and scannable UPI QR code right
            after booking. Adding a UPI ID enables instant dynamic QR codes with exact
            booking amounts and references.
          </p>
        </div>

        {savedBanner && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-700/25 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-400/25 dark:bg-[#192821] dark:text-emerald-300"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>Payment details saved and synced to tourist checkout.</span>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-red-700/25 bg-red-50/80 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
          >
            {formError}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-ink-secondary">
            Active payment mode
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "DIRECT_UPI_GPAY", label: "Google Pay / UPI" },
                { id: "RAZORPAY", label: "Razorpay (Future)" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProvider(opt.id)}
                className={`min-h-10 rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 ${
                  provider === opt.id
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-input text-ink-secondary hover:border-control hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Google Pay / Direct UPI Section */}
        <div className="space-y-4 border-t border-line pt-5">
          <p className="text-xs font-medium text-ink">Google Pay / Direct UPI details</p>

          <div className="space-y-1.5">
            <label
              htmlFor="agency-gpay-phone"
              className="block text-xs font-medium text-ink-secondary"
            >
              Receiving Google Pay mobile number
            </label>
            <input
              id="agency-gpay-phone"
              type="tel"
              value={gpayPhone}
              onChange={(e) => setGpayPhone(e.target.value)}
              placeholder="+91 98101 11003"
              maxLength={25}
              className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 font-mono text-sm tabular-nums text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="agency-upi-id"
              className="block text-xs font-medium text-ink-secondary"
            >
              UPI ID / VPA (recommended for instant QR code)
            </label>
            <input
              id="agency-upi-id"
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g., gulmargtours@okicici"
              maxLength={100}
              className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="agency-upi-name"
              className="block text-xs font-medium text-ink-secondary"
            >
              Verified payee / account holder name
            </label>
            <input
              id="agency-upi-name"
              type="text"
              value={upiDisplayName}
              onChange={(e) => setUpiDisplayName(e.target.value)}
              placeholder="Name shown in Google Pay"
              maxLength={150}
              className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        {/* Optional Razorpay Details */}
        <div className="space-y-4 border-t border-line pt-5">
          <div>
            <p className="text-xs font-medium text-ink">
              Razorpay settlement details (optional)
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Store your Razorpay Route linked account or Key ID for automated gateway
              payouts when enabled.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="agency-rzp-acc"
                className="block text-xs font-medium text-ink-secondary"
              >
                Razorpay Account ID
              </label>
              <input
                id="agency-rzp-acc"
                type="text"
                value={razorpayAccountId}
                onChange={(e) => setRazorpayAccountId(e.target.value)}
                placeholder="acc_..."
                maxLength={64}
                className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="agency-rzp-key"
                className="block text-xs font-medium text-ink-secondary"
              >
                Razorpay Key ID
              </label>
              <input
                id="agency-rzp-key"
                type="text"
                value={razorpayKeyId}
                onChange={(e) => setRazorpayKeyId(e.target.value)}
                placeholder="rzp_live_..."
                maxLength={64}
                className="min-h-10 w-full rounded-lg border border-line bg-input px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-line bg-card px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 rounded-lg border border-control bg-card px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
        >
          Close
        </button>
        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="min-h-10 rounded-lg bg-accent px-5 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50"
        >
          {saveMutation.isPending ? "Saving..." : "Save payment details"}
        </button>
      </div>
    </form>
  );
}
