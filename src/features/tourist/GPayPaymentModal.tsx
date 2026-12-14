// src/features/tourist/GPayPaymentModal.tsx
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImagePlus,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import type { Booking, PaymentRecord } from "@/types";

interface GPayPaymentModalProps {
  open: boolean;
  booking: Booking | null;
  initialAmount?: string;
  cancelLabel?: string;
  onClose: () => void;
  onBookingUpdated?: (updated: Booking) => void;
  onViewReceipt?: (bookingId: number) => void;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildClientUpiUri(
  upiId: string,
  payeeName: string,
  amountNum: number,
  bookingRef: string
): string {
  const cleanedUpi = upiId.trim();
  if (!cleanedUpi || !Number.isFinite(amountNum) || amountNum < 1) return "";
  const formattedAmt = roundCurrency(amountNum).toFixed(2);
  const pn = encodeURIComponent(payeeName.slice(0, 50));
  const tn = encodeURIComponent(`BharatYatra ${bookingRef}`);
  return `upi://pay?pa=${encodeURIComponent(cleanedUpi)}&pn=${pn}&am=${formattedAmt}&cu=INR&tn=${tn}`;
}

export function GPayPaymentModal({
  open,
  booking: initialBooking,
  initialAmount,
  cancelLabel = "Close",
  onClose,
  onBookingUpdated,
  onViewReceipt,
}: GPayPaymentModalProps) {
  if (!open || !initialBooking) return null;

  return (
    <GPayPaymentModalContent
      key={`${initialBooking.id}-${initialAmount ?? ""}`}
      initialBooking={initialBooking}
      initialAmount={initialAmount}
      cancelLabel={cancelLabel}
      onClose={onClose}
      onBookingUpdated={onBookingUpdated}
      onViewReceipt={onViewReceipt}
    />
  );
}

function GPayPaymentModalContent({
  initialBooking,
  initialAmount,
  cancelLabel,
  onClose,
  onBookingUpdated,
  onViewReceipt,
}: {
  initialBooking: Booking;
  initialAmount?: string;
  cancelLabel: string;
  onClose: () => void;
  onBookingUpdated?: (updated: Booking) => void;
  onViewReceipt?: (bookingId: number) => void;
}) {
  const queryClient = useQueryClient();

  const [activeBooking, setActiveBooking] = useState<Booking>(initialBooking);
  const [amountInr, setAmountInr] = useState(() => {
    const summary = initialBooking.payment_summary;
    const submittable = Number(
      summary?.submittable_balance ?? initialBooking.total_amount ?? 0
    );
    const parsedInitial = initialAmount ? Number(initialAmount) : NaN;
    return Number.isFinite(parsedInitial) &&
      parsedInitial >= 1 &&
      parsedInitial <= submittable + 0.001
      ? roundCurrency(parsedInitial).toFixed(2)
      : summary?.gpay_instructions?.suggested_amount ||
          summary?.submittable_balance ||
          initialBooking.total_amount;
  });
  const [senderPhone, setSenderPhone] = useState(
    () =>
      initialBooking.payments?.[0]?.sender_phone ||
      initialBooking.tourist_phone ||
      ""
  );
  const [senderUpiId, setSenderUpiId] = useState(
    () => initialBooking.payments?.[0]?.sender_upi_id || ""
  );
  const [utrNumber, setUtrNumber] = useState("");
  const [touristNote, setTouristNote] = useState("");
  const [proofImageUrl, setProofImageUrl] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [justSubmitted, setJustSubmitted] = useState<PaymentRecord | null>(null);
  const [showSuccessView, setShowSuccessView] = useState(false);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const summary = activeBooking.payment_summary;
  const gpay = summary?.gpay_instructions;
  const payments = activeBooking.payments ?? [];
  const submittableBalance = roundCurrency(
    Number(summary?.submittable_balance ?? activeBooking.total_amount ?? 0)
  );
  const remainingBalance = roundCurrency(
    Number(summary?.remaining_balance ?? activeBooking.total_amount ?? 0)
  );
  const verifiedPaid = roundCurrency(Number(summary?.verified_paid_amount ?? 0));
  const pendingVerification = roundCurrency(
    Number(summary?.pending_verification_amount ?? 0)
  );
  const totalAmount = roundCurrency(Number(activeBooking.total_amount ?? 0));

  const parsedAmount = Number(amountInr);
  const isAmountValid =
    amountInr.trim() !== "" &&
    Number.isFinite(parsedAmount) &&
    parsedAmount >= 1 &&
    parsedAmount <= submittableBalance + 0.001;
  const remainingAfterThis = isAmountValid
    ? Math.max(0, roundCurrency(submittableBalance - parsedAmount))
    : submittableBalance;

  const utrDigits = utrNumber.replace(/\D/g, "").slice(0, 12);
  const isUtrValid = utrDigits.length === 12;
  const isProofUploaded = Boolean(proofImageUrl.trim());

  const liveUpiUri = useMemo(() => {
    if (!gpay?.receiver_upi_id || !isAmountValid) return "";
    return buildClientUpiUri(
      gpay.receiver_upi_id,
      gpay.receiver_name || activeBooking.agency_name_snapshot || "Agency",
      parsedAmount,
      activeBooking.booking_ref
    );
  }, [activeBooking, gpay, isAmountValid, parsedAmount]);

  const copyValue = async (key: string, value: string) => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleProofUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    setFormError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post<{ image_url: string }>(
        "/payments/upload-proof/",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        }
      );
      setProofImageUrl(res.data.image_url);
    } catch (err) {
      setFormError(extractApiError(err, "Could not upload payment screenshot."));
    } finally {
      setUploadingProof(false);
      e.target.value = "";
    }
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{
        detail: string;
        payment: PaymentRecord;
        booking: Booking;
      }>(`/bookings/${activeBooking.id}/payments/submit/`, {
        amount_inr: roundCurrency(parsedAmount).toFixed(2),
        sender_phone: senderPhone.trim(),
        sender_upi_id: senderUpiId.trim(),
        utr_number: utrDigits,
        proof_image_url: proofImageUrl.trim(),
        tourist_note: touristNote.trim(),
      });
      return res.data;
    },
    onSuccess: (res) => {
      setFormError("");
      setJustSubmitted(res.payment);
      setActiveBooking(res.booking);
      setUtrNumber("");
      setTouristNote("");
      setProofImageUrl("");
      const nextSuggested =
        res.booking.payment_summary?.gpay_instructions?.suggested_amount ||
        res.booking.payment_summary?.submittable_balance ||
        "0.00";
      setAmountInr(nextSuggested);
      setShowSuccessView(true);

      queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["agency-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["agency-payments"] });
      queryClient.invalidateQueries({ queryKey: ["booking-receipt"] });
      onBookingUpdated?.(res.booking);
    },
    onError: (err) => {
      setFormError(extractApiError(err, "Could not submit payment proof."));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!isAmountValid) {
      setFormError(
        `Enter an amount between ₹1 and ${formatINR(submittableBalance)}.`
      );
      return;
    }
    if (!isUtrValid) {
      setFormError(
        "Enter the exact 12-digit numeric UPI Transaction ID (UTR) from your Google Pay receipt."
      );
      return;
    }
    if (!isProofUploaded) {
      setFormError("Upload your Google Pay payment screenshot before submitting.");
      return;
    }

    submitMutation.mutate();
  };

  const progressPct =
    totalAmount > 0
      ? Math.min(100, Math.round((verifiedPaid / totalAmount) * 100))
      : 0;
  const pendingPct =
    totalAmount > 0
      ? Math.min(
          100 - progressPct,
          Math.round((pendingVerification / totalAmount) * 100)
        )
      : 0;

  const presetChips = [
    ...(submittableBalance > 100000
      ? [{ label: "₹1,00,000 UPI cap", value: 100000 }]
      : []),
    ...(submittableBalance >= 4
      ? [
          {
            label: "25%",
            value: Math.max(1, Math.round(submittableBalance * 0.25)),
          },
          {
            label: "50%",
            value: Math.max(1, Math.round(submittableBalance * 0.5)),
          },
        ]
      : []),
    {
      label: `Full balance (${formatINR(submittableBalance)})`,
      value: submittableBalance,
    },
  ];

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gpay-modal-title"
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-card shadow-2xl sm:max-w-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <p className="font-mono text-xs tabular-nums text-accent-link">
              {activeBooking.booking_ref} · Google Pay (Direct UPI)
            </p>
            <h3
              id="gpay-modal-title"
              className="mt-0.5 truncate font-display text-2xl font-normal text-ink"
            >
              {activeBooking.package_title_snapshot}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment window"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {/* ANIMATED INSTANT-VERIFIED CONFIRMATION SCREEN */}
        {showSuccessView && justSubmitted ? (
          <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto overscroll-contain px-4 py-8 text-center sm:px-6 sm:py-10">
            <div className="relative flex h-20 w-20 items-center justify-center">
              <span
                className="animate-gpay-ring absolute inset-0 rounded-full bg-emerald-500/30"
                aria-hidden="true"
              />
              <div className="animate-gpay-pop relative flex h-16 w-16 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <svg
                  viewBox="0 0 36 36"
                  className="h-9 w-9"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M8.5 18.5L15 25L27.5 11.5"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-gpay-check"
                  />
                </svg>
              </div>
            </div>

            <h4 className="mt-5 font-display text-2xl font-normal tracking-tight text-ink">
              Payment verified &amp; recorded
            </h4>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-ink-secondary">
              <span className="font-mono font-medium text-ink">
                {formatINR(justSubmitted.amount_inr)}
              </span>{" "}
              has been credited to{" "}
              <span className="font-medium text-ink">
                {activeBooking.agency_name_snapshot}
              </span>
              . Your booking is confirmed and your official payment receipt is ready.
            </p>

            {/* Instant Verified Receipt Card */}
            <div className="mt-6 w-full max-w-md space-y-2 rounded-xl border border-line bg-subtle/60 p-4 text-left text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Installment</span>
                <span className="font-mono font-medium tabular-nums text-ink">
                  #{justSubmitted.installment_number} ·{" "}
                  {formatINR(justSubmitted.amount_inr)}
                </span>
              </div>
              {justSubmitted.receipt_number && (
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Receipt ID</span>
                  <span className="font-mono font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
                    {justSubmitted.receipt_number}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">UPI Transaction ID (UTR)</span>
                <span className="font-mono font-medium tabular-nums text-ink">
                  {justSubmitted.utr_number}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Status</span>
                <span className="font-medium text-emerald-700 dark:text-emerald-300">
                  Verified automatically
                </span>
              </div>
              <div className="flex justify-between gap-2 border-t border-line pt-2">
                <span className="text-ink-muted">Remaining balance</span>
                <span className="font-mono font-medium tabular-nums text-accent-link">
                  {remainingBalance > 0
                    ? formatINR(remainingBalance)
                    : "₹0 (Paid in full)"}
                </span>
              </div>
            </div>

            <div className="mt-7 flex w-full max-w-md flex-col-reverse gap-2.5 sm:flex-row sm:justify-center">
              {submittableBalance > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSuccessView(false)}
                  className="min-h-10 rounded-lg border border-control bg-card px-4 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                >
                  Pay another piece
                </button>
              )}
              {onViewReceipt && (
                <button
                  type="button"
                  onClick={() => onViewReceipt(activeBooking.id)}
                  className="min-h-10 rounded-lg border border-emerald-700/30 bg-emerald-50/75 px-4 text-xs font-medium text-emerald-800 transition-colors duration-150 hover:bg-emerald-100/80 dark:border-emerald-400/30 dark:bg-[#192821] dark:text-emerald-300"
                >
                  View receipt (PDF)
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 flex-1 rounded-lg bg-accent px-5 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          /* PAYMENT SUBMISSION FORM */
          <form
            id="gpay-proof-form"
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
              {/* Money Breakdown Ledger */}
              <div className="space-y-3 rounded-xl border border-line bg-subtle/60 p-4">
                <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-ink-muted">Trip total</p>
                    <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-ink">
                      {formatINR(totalAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Verified paid</p>
                    <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
                      {formatINR(verifiedPaid)}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">In review</p>
                    <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-amber-800 dark:text-amber-300">
                      {formatINR(pendingVerification)}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Remaining due</p>
                    <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-accent-link">
                      {formatINR(remainingBalance)}
                    </p>
                  </div>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                  <div className="flex h-full w-full">
                    {progressPct > 0 && (
                      <div
                        className="h-full bg-emerald-600 dark:bg-emerald-400"
                        style={{ width: `${progressPct}%` }}
                      />
                    )}
                    {pendingPct > 0 && (
                      <div
                        className="h-full bg-amber-500/80 dark:bg-amber-400/80"
                        style={{ width: `${pendingPct}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Split Cap Advisory */}
              {summary?.needs_split && submittableBalance > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-700/25 bg-amber-50/75 p-3.5 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-[#2A2316] dark:text-amber-200">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={1.5}
                  />
                  <span>
                    Indian banks cap single UPI transfers at{" "}
                    <strong className="font-mono font-medium">
                      ₹1,00,000 / day
                    </strong>
                    . Pay in comfortable pieces—every verified transfer deducts
                    automatically from{" "}
                    <span className="font-mono">
                      {activeBooking.booking_ref}
                    </span>
                    .
                  </span>
                </div>
              )}

              {/* Previous Installments History */}
              {payments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-ink-secondary">
                    Payment history ({payments.length})
                  </p>
                  <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-card text-xs">
                    {payments.map((p) => (
                      <div key={p.id} className="space-y-1 px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-medium tabular-nums text-ink">
                            #{p.installment_number} · {formatINR(p.amount_inr)}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                              p.status === "VERIFIED"
                                ? "bg-emerald-50 text-emerald-800 dark:bg-[#192821] dark:text-emerald-300"
                                : p.status === "REJECTED"
                                  ? "bg-red-50 text-red-800 dark:bg-[#291B1A] dark:text-red-300"
                                  : "bg-amber-50 text-amber-900 dark:bg-[#2A2316] dark:text-amber-200"
                            }`}
                          >
                            {p.status === "VERIFIED"
                              ? `Verified · ${p.receipt_number || ""}`
                              : p.status === "REJECTED"
                                ? "Rejected"
                                : "Awaiting agency verification"}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                          UTR {p.utr_number} · {p.sender_phone} →{" "}
                          {p.receiver_phone}
                        </p>
                        {p.status === "REJECTED" && p.rejection_reason && (
                          <p className="text-red-700 dark:text-red-300">
                            Reason: {p.rejection_reason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3-Step Payment Flow */}
              {submittableBalance > 0 ? (
                <>
                  {formError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-700/25 bg-red-50/80 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                    >
                      {formError}
                    </div>
                  )}

                  {/* STEP 1: Choose Amount */}
                  <div className="space-y-3 rounded-xl border border-line bg-card p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <label
                        htmlFor="pay-amt"
                        className="text-xs font-medium text-ink"
                      >
                        Step 1 · Choose amount to pay now (₹)
                      </label>
                      <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                        Max payable now: {formatINR(submittableBalance)}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        id="pay-amt"
                        type="number"
                        required
                        min={1}
                        max={submittableBalance}
                        step="0.01"
                        value={amountInr}
                        onChange={(e) => {
                          setAmountInr(e.target.value);
                          setFormError("");
                        }}
                        className="min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 font-mono text-base font-medium tabular-nums text-ink focus:border-accent focus:outline-none sm:w-48"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {presetChips.map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => {
                              setAmountInr(roundCurrency(chip.value).toFixed(2));
                              setFormError("");
                            }}
                            className="rounded-md border border-line bg-subtle px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary transition-colors duration-150 hover:border-control hover:text-ink"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {isAmountValid ? (
                      <p className="font-mono text-xs tabular-nums text-ink-secondary">
                        Paying{" "}
                        <span className="font-medium text-ink">
                          {formatINR(parsedAmount)}
                        </span>{" "}
                        now → balance due after this transfer:{" "}
                        <span className="font-medium text-accent-link">
                          {formatINR(remainingAfterThis)}
                        </span>
                      </p>
                    ) : (
                      <p className="text-xs font-medium text-red-700 dark:text-red-300">
                        Enter a valid amount between ₹1 and{" "}
                        {formatINR(submittableBalance)} to generate your QR code.
                      </p>
                    )}
                  </div>

                  {/* STEP 2: Scan QR or Copy Agency Details */}
                  <div className="grid grid-cols-1 gap-4 rounded-xl border border-line bg-card p-4 sm:grid-cols-12">
                    <div className="space-y-3 sm:col-span-7">
                      <div className="flex items-center gap-2 text-xs font-medium text-ink">
                        <Smartphone
                          className="h-4 w-4 text-accent-link"
                          strokeWidth={1.5}
                        />
                        <span>Step 2 · Send via Google Pay to agency</span>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-[11px] text-ink-muted">
                              Receiver (Agency)
                            </p>
                            <p className="truncate font-medium text-ink">
                              {gpay?.receiver_name ||
                                activeBooking.agency_name_snapshot}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-[11px] text-ink-muted">
                              Agency Google Pay number
                            </p>
                            <p className="font-mono font-medium tabular-nums text-ink">
                              {gpay?.receiver_phone ||
                                activeBooking.agency_phone ||
                                "Contact agency"}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              copyValue(
                                "phone",
                                gpay?.receiver_phone ||
                                  activeBooking.agency_phone ||
                                  ""
                              )
                            }
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line bg-card px-2 text-[11px] font-medium text-ink hover:bg-elevated"
                          >
                            {copiedField === "phone" ? (
                              <Check
                                className="h-3.5 w-3.5 text-emerald-600"
                                strokeWidth={1.5}
                              />
                            ) : (
                              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                            )}
                            <span>
                              {copiedField === "phone" ? "Copied" : "Copy"}
                            </span>
                          </button>
                        </div>

                        {gpay?.receiver_upi_id && (
                          <div className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2">
                            <div className="min-w-0">
                              <p className="text-[11px] text-ink-muted">
                                Agency UPI ID
                              </p>
                              <p className="truncate font-mono font-medium text-ink">
                                {gpay.receiver_upi_id}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                copyValue("upi", gpay.receiver_upi_id)
                              }
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line bg-card px-2 text-[11px] font-medium text-ink hover:bg-elevated"
                            >
                              {copiedField === "upi" ? (
                                <Check
                                  className="h-3.5 w-3.5 text-emerald-600"
                                  strokeWidth={1.5}
                                />
                              ) : (
                                <Copy
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.5}
                                />
                              )}
                              <span>
                                {copiedField === "upi" ? "Copied" : "Copy"}
                              </span>
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-[11px] text-ink-muted">
                              Add note in Google Pay
                            </p>
                            <p className="font-mono font-medium text-ink">
                              {activeBooking.booking_ref}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              copyValue("ref", activeBooking.booking_ref)
                            }
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line bg-card px-2 text-[11px] font-medium text-ink hover:bg-elevated"
                          >
                            {copiedField === "ref" ? (
                              <Check
                                className="h-3.5 w-3.5 text-emerald-600"
                                strokeWidth={1.5}
                              />
                            ) : (
                              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                            )}
                            <span>
                              {copiedField === "ref" ? "Copied" : "Copy"}
                            </span>
                          </button>
                        </div>
                      </div>

                      {liveUpiUri && (
                        <a
                          href={liveUpiUri}
                          className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-control bg-subtle px-3 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-elevated sm:hidden"
                        >
                          <span>Open Google Pay / UPI app</span>
                          <ExternalLink
                            className="h-3.5 w-3.5"
                            strokeWidth={1.5}
                          />
                        </a>
                      )}
                    </div>

                    {/* Dynamic QR Code Box */}
                    <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-subtle/40 p-4 text-center sm:col-span-5">
                      {liveUpiUri ? (
                        <>
                          <div className="rounded-xl bg-white p-3 shadow-sm">
                            <QRCodeSVG value={liveUpiUri} size={144} level="M" />
                          </div>
                          <p className="mt-2.5 font-mono text-xs font-medium tabular-nums text-ink">
                            Scan to pay {formatINR(parsedAmount)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            Works with Google Pay, PhonePe &amp; Paytm
                          </p>
                        </>
                      ) : gpay?.receiver_upi_id ? (
                        <p className="px-2 text-xs text-ink-muted">
                          Enter a valid amount in Step 1 to generate the QR code.
                        </p>
                      ) : (
                        <div className="space-y-1.5 px-2">
                          <p className="text-xs font-medium text-ink">
                            Pay via GPay phone number
                          </p>
                          <p className="text-[11px] leading-relaxed text-ink-muted">
                            Open Google Pay → <strong>Pay phone number</strong>{" "}
                            → paste{" "}
                            <span className="font-mono text-ink">
                              {gpay?.receiver_phone ||
                                activeBooking.agency_phone}
                            </span>{" "}
                            and transfer{" "}
                            <span className="font-mono text-ink">
                              {isAmountValid
                                ? formatINR(parsedAmount)
                                : "your amount"}
                            </span>
                            .
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* STEP 3: Submit 12-Digit UTR + Required Screenshot */}
                  <div className="space-y-3.5 rounded-xl border border-line bg-card p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-medium text-ink">
                        Step 3 · Confirm with 12-digit UTR &amp; GPay screenshot
                      </p>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isUtrValid
                            ? "font-medium text-emerald-700 dark:text-emerald-300"
                            : "text-ink-muted"
                        }`}
                      >
                        {utrDigits.length}/12 digits
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="pay-utr"
                          className="block text-xs font-medium text-ink-secondary"
                        >
                          12-digit UPI Transaction ID (UTR) *
                        </label>
                        <input
                          id="pay-utr"
                          type="text"
                          required
                          inputMode="numeric"
                          maxLength={12}
                          value={utrDigits}
                          onChange={(e) => {
                            setUtrNumber(
                              e.target.value.replace(/\D/g, "").slice(0, 12)
                            );
                            setFormError("");
                          }}
                          placeholder="e.g., 434812908765"
                          className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 font-mono text-sm tracking-wider tabular-nums text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                        />
                        <p className="text-[11px] text-ink-muted">
                          In Google Pay receipt, copy the{" "}
                          <strong>12-digit numeric UPI transaction ID</strong>{" "}
                          (not the alphanumeric Google transaction ID).
                        </p>
                      </div>

                      {/* Required GPay Screenshot Upload with Thumbnail Preview */}
                      <div className="space-y-1.5 sm:col-span-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink-secondary">
                            GPay payment screenshot *
                          </span>
                          <span
                            className={`font-mono text-[11px] ${
                              isProofUploaded
                                ? "font-medium text-emerald-700 dark:text-emerald-300"
                                : "text-amber-800 dark:text-amber-300"
                            }`}
                          >
                            {isProofUploaded ? "Attached" : "Required"}
                          </span>
                        </div>

                        {isProofUploaded ? (
                          <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-700/25 bg-emerald-50/40 p-2.5 dark:border-emerald-400/25 dark:bg-[#192821]/60">
                            <div className="flex min-w-0 items-center gap-3">
                              <img
                                src={proofImageUrl}
                                alt="Uploaded Google Pay screenshot"
                                className="h-12 w-12 shrink-0 rounded-md border border-line object-cover"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-ink">
                                  Screenshot attached
                                </p>
                                <p className="text-[11px] text-ink-muted">
                                  Visible to{" "}
                                  {activeBooking.agency_name_snapshot} for
                                  verification
                                </p>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <label className="inline-flex min-h-8 cursor-pointer items-center rounded-md border border-control bg-card px-2.5 text-[11px] font-medium text-ink hover:bg-subtle">
                                Replace
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={uploadingProof}
                                  className="hidden"
                                  onChange={handleProofUpload}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => setProofImageUrl("")}
                                aria-label="Remove uploaded screenshot"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-card text-ink-muted hover:text-red-600"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.5}
                                />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-control bg-subtle/50 px-4 py-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-accent hover:bg-subtle">
                            <ImagePlus
                              className="h-4 w-4 text-accent-link"
                              strokeWidth={1.5}
                            />
                            <span>
                              {uploadingProof
                                ? "Uploading screenshot..."
                                : "Upload Google Pay payment screenshot (PNG / JPG)"}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingProof}
                              className="hidden"
                              onChange={handleProofUpload}
                            />
                          </label>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="pay-sender-phone"
                          className="block text-xs font-medium text-ink-secondary"
                        >
                          Your Google Pay mobile number
                        </label>
                        <input
                          id="pay-sender-phone"
                          type="tel"
                          value={senderPhone}
                          onChange={(e) => setSenderPhone(e.target.value)}
                          placeholder="Leave blank to use account phone"
                          className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 font-mono text-sm tabular-nums text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="pay-sender-upi"
                          className="block text-xs font-medium text-ink-secondary"
                        >
                          Your UPI ID (optional)
                        </label>
                        <input
                          id="pay-sender-upi"
                          type="text"
                          value={senderUpiId}
                          onChange={(e) => setSenderUpiId(e.target.value)}
                          placeholder="e.g., yourname@okhdfcbank"
                          className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="pay-note"
                          className="block text-xs font-medium text-ink-secondary"
                        >
                          Note for agency (optional)
                        </label>
                        <input
                          id="pay-note"
                          type="text"
                          maxLength={280}
                          value={touristNote}
                          onChange={(e) => setTouristNote(e.target.value)}
                          placeholder="e.g., First advance via GPay"
                          className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-subtle/50 p-6 text-center">
                  <CheckCircle2
                    className="h-8 w-8 text-emerald-600 dark:text-emerald-400"
                    strokeWidth={1.5}
                  />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-ink">
                      {summary?.payment_state === "PAID"
                        ? "Booking paid in full"
                        : "Remaining balance submitted for agency verification"}
                    </p>
                    <p className="text-xs text-ink-secondary">
                      {summary?.payment_state === "PAID"
                        ? "Your official BharatYatra payment receipt is ready."
                        : "As soon as the agency confirms receipt in Google Pay, your receipt and balance update automatically."}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    {summary?.receipt_ready && onViewReceipt && (
                      <button
                        type="button"
                        onClick={() => onViewReceipt(activeBooking.id)}
                        className="min-h-10 rounded-lg bg-accent px-4 text-xs font-medium text-accent-ink hover:bg-accent-hover"
                      >
                        View official receipt
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-10 rounded-lg border border-control bg-card px-4 text-xs font-medium text-ink hover:bg-subtle"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Footer */}
            {submittableBalance > 0 && (
              <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-line bg-card px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="hidden font-mono text-[11px] tabular-nums text-ink-muted sm:block">
                  {!isAmountValid
                    ? "Set a valid amount in Step 1"
                    : !isUtrValid
                      ? "Enter 12-digit UTR in Step 3"
                      : !isProofUploaded
                        ? "Upload GPay screenshot in Step 3"
                        : `Ready to submit ${formatINR(parsedAmount)} proof`}
                </p>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-10 rounded-lg border border-control bg-card px-4 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                  >
                    {cancelLabel}
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submitMutation.isPending ||
                      uploadingProof ||
                      !isAmountValid ||
                      !isUtrValid ||
                      !isProofUploaded
                    }
                    className="min-h-10 rounded-lg bg-accent px-5 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {submitMutation.isPending
                      ? "Confirming..."
                      : isAmountValid
                        ? `Confirm ${formatINR(parsedAmount)} payment`
                        : "Confirm payment"}
                  </button>
                </div>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
