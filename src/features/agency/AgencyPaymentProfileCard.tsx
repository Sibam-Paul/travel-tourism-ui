// src/features/agency/AgencyPaymentProfileCard.tsx
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, QrCode, RotateCcw, Save } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { api, extractApiError } from "@/lib/api";
import {
  PaymentDetailsFields,
  type PaymentDetailsDraft,
} from "@/components/PaymentDetailsFields";
import type { AgencyPaymentProfile } from "@/types";

interface AgencyPaymentProfileCardProps {
  sectionId?: string;
}

const EMPTY_DRAFT: PaymentDetailsDraft = {
  preferred_payment_provider: "DIRECT_UPI_GPAY",
  gpay_phone: "",
  upi_id: "",
  upi_display_name: "",
  razorpay_account_id: "",
  razorpay_key_id: "",
};

function toDraft(profile: AgencyPaymentProfile): PaymentDetailsDraft {
  return {
    preferred_payment_provider: profile.preferred_payment_provider || "DIRECT_UPI_GPAY",
    gpay_phone: profile.gpay_phone || "",
    upi_id: profile.upi_id || "",
    upi_display_name: profile.upi_display_name || "",
    razorpay_account_id: profile.razorpay_account_id || "",
    razorpay_key_id: profile.razorpay_key_id || "",
  };
}

export function AgencyPaymentProfileCard({
  sectionId = "agency-payment-profile",
}: AgencyPaymentProfileCardProps) {
  const queryClient = useQueryClient();

  const [editedDraft, setEditedDraft] = useState<PaymentDetailsDraft | null>(null);
  const [formError, setFormError] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const { data: profile, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["agency-payment-settings"],
    queryFn: async () => {
      const res = await api.get<AgencyPaymentProfile>("/agency/payment-settings/");
      return res.data;
    },
  });

  const draft = useMemo(
    () => editedDraft ?? (profile ? toDraft(profile) : EMPTY_DRAFT),
    [editedDraft, profile]
  );

  const isDirty = useMemo(() => {
    if (!profile || !editedDraft) return false;
    const base = toDraft(profile);
    return (
      editedDraft.preferred_payment_provider !== base.preferred_payment_provider ||
      editedDraft.gpay_phone.trim() !== base.gpay_phone.trim() ||
      editedDraft.upi_id.trim() !== base.upi_id.trim() ||
      editedDraft.upi_display_name.trim() !== base.upi_display_name.trim() ||
      editedDraft.razorpay_account_id.trim() !== base.razorpay_account_id.trim() ||
      editedDraft.razorpay_key_id.trim() !== base.razorpay_key_id.trim()
    );
  }, [editedDraft, profile]);

  const effectivePhone =
    draft.gpay_phone.trim() || profile?.agency_phone || profile?.effective_gpay_phone || "";
  const effectiveName =
    draft.upi_display_name.trim() || profile?.agency_name || profile?.effective_upi_name || "Agency";
  const cleanedUpi = draft.upi_id.trim();

  const testQrUri = useMemo(() => {
    if (!cleanedUpi || !/^[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z0-9]{2,32}$/.test(cleanedUpi)) {
      return "";
    }
    return `upi://pay?pa=${encodeURIComponent(cleanedUpi)}&pn=${encodeURIComponent(
      effectiveName.slice(0, 50)
    )}&cu=INR&tn=${encodeURIComponent("BharatYatra Verification")}`;
  }, [cleanedUpi, effectiveName]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await api.patch<AgencyPaymentProfile>("/agency/payment-settings/", {
        preferred_payment_provider: draft.preferred_payment_provider,
        gpay_phone: draft.gpay_phone.trim(),
        upi_id: draft.upi_id.trim(),
        upi_display_name: draft.upi_display_name.trim(),
        razorpay_account_id: draft.razorpay_account_id.trim(),
        razorpay_key_id: draft.razorpay_key_id.trim(),
      });
      return res.data;
    },
    onSuccess: (updated) => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      setFormError("");
      setSavedNotice(true);
      setEditedDraft(null);
      queryClient.setQueryData(["agency-payment-settings"], updated);
      queryClient.invalidateQueries({ queryKey: ["agency-dashboard"] });
      noticeTimerRef.current = setTimeout(() => setSavedNotice(false), 3500);
    },
    onError: (err) => {
      setSavedNotice(false);
      setFormError(extractApiError(err, "Could not update payment details."));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSavedNotice(false);

    if (draft.gpay_phone.trim()) {
      const digits = draft.gpay_phone.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) {
        setFormError("Enter a valid 10-digit Google Pay mobile number.");
        return;
      }
    }
    if (cleanedUpi && !/^[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z0-9]{2,32}$/.test(cleanedUpi)) {
      setFormError("Enter a valid UPI ID (e.g., agencyname@okicici).");
      return;
    }

    saveMutation.mutate();
  };

  const handleReset = () => {
    setEditedDraft(null);
    setFormError("");
    setSavedNotice(false);
  };

  return (
    <section
      id={sectionId}
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-card"
    >
      <div className="flex flex-col justify-between gap-2 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 className="font-display text-xl font-normal tracking-tight text-ink">
            Payout &amp; Receiving Account
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Update the Google Pay phone number, UPI ID, or Razorpay details shown to tourists at
            checkout.
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 self-start rounded-md px-2.5 py-0.5 font-mono text-xs font-medium sm:self-auto ${
            cleanedUpi
              ? "border border-emerald-700/20 bg-emerald-50/75 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300"
              : "border border-amber-700/25 bg-amber-50/80 text-amber-900 dark:border-amber-400/25 dark:bg-[#2A2316] dark:text-amber-200"
          }`}
        >
          {cleanedUpi ? "QR + GPay Active" : "Phone-only GPay"}
        </span>
      </div>

      {isLoading ? (
        <div className="p-6">
          <div className="h-28 rounded-xl bg-subtle" />
        </div>
      ) : isError ? (
        <div className="p-6">
          <div
            role="alert"
            className="flex flex-col justify-between gap-3 rounded-xl border border-red-700/25 bg-red-50/80 p-4 text-xs text-red-800 sm:flex-row sm:items-center dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
          >
            <span>{extractApiError(error, "Could not load payment profile.")}</span>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg border border-control bg-card px-3 font-medium text-ink hover:bg-subtle"
            >
              Retry
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
          {savedNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-700/25 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-400/25 dark:bg-[#192821] dark:text-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>
                Payment details updated. All unpaid tourist checkouts now use these details.
              </span>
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

          <div className="rounded-xl border border-line bg-subtle/40 p-4 sm:p-5">
            <PaymentDetailsFields
              idPrefix="agency-inline"
              value={draft}
              onChange={(next) => {
                setEditedDraft(next);
                setSavedNotice(false);
              }}
              fallbackPhone={profile?.agency_phone}
              fallbackName={profile?.agency_name}
              disabled={saveMutation.isPending}
            />
          </div>

          {/* Live Tourist Checkout Preview + Save Controls */}
          <div className="flex flex-col justify-between gap-4 border-t border-line pt-4 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3.5 text-xs">
              {testQrUri ? (
                <div className="shrink-0 rounded-lg border border-line bg-white p-1.5">
                  <QRCodeSVG value={testQrUri} size={52} level="M" />
                </div>
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-control bg-subtle text-ink-muted">
                  <QrCode className="h-5 w-5" strokeWidth={1.5} />
                </div>
              )}

              <div className="min-w-0 space-y-0.5">
                <p className="font-medium text-ink">Tourist checkout preview</p>
                <p className="truncate font-mono text-[11px] tabular-nums text-ink-secondary">
                  Payee: <span className="text-ink">{effectiveName}</span> · GPay:{" "}
                  <span className="text-ink">{effectivePhone || "Not set"}</span>
                </p>
                <p className="truncate font-mono text-[11px] text-ink-muted">
                  {testQrUri
                    ? `UPI QR active (${cleanedUpi}) — scan with Google Pay to self-verify`
                    : "Add a valid UPI ID above to enable instant QR codes"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isDirty && (
                <button
                  type="button"
                  disabled={saveMutation.isPending}
                  onClick={handleReset}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-control bg-card px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Discard</span>
                </button>
              )}

              <button
                type="submit"
                disabled={!isDirty || saveMutation.isPending}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>
                  {saveMutation.isPending
                    ? "Saving..."
                    : isDirty
                      ? "Save payment details"
                      : "Saved"}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
