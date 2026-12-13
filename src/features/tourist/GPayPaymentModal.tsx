// src/features/tourist/GPayPaymentModal.tsx
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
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
  X,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import { Portal } from "@/components/Portal";
import type { Booking, PaymentRecord } from "@/types";

interface GPayPaymentModalProps {
  open: boolean;
  booking: Booking | null;
  initialAmount?: string;
  onClose: () => void;
  onBookingUpdated?: (updated: Booking) => void;
  onViewReceipt?: (bookingId: number) => void;
}

function buildClientUpiUri(
  upiId: string,
  payeeName: string,
  amountStr: string,
  bookingRef: string
): string {
  const cleanedUpi = upiId.trim();
  const numericAmount = Number(amountStr);
  if (!cleanedUpi || !Number.isFinite(numericAmount) || numericAmount <= 0) return "";
  const formattedAmt = numericAmount.toFixed(2);
  const pn = encodeURIComponent(payeeName.slice(0, 50));
  const tn = encodeURIComponent(`BharatYatra ${bookingRef}`);
  return `upi://pay?pa=${encodeURIComponent(cleanedUpi)}&pn=${pn}&am=${formattedAmt}&cu=INR&tn=${tn}&tr=${encodeURIComponent(bookingRef)}`;
}

export function GPayPaymentModal({
  open,
  booking,
  initialAmount,
  onClose,
  onBookingUpdated,
  onViewReceipt,
}: GPayPaymentModalProps) {
  if (!open || !booking) return null;

  return (
    <GPayPaymentModalContent
      key={`${booking.id}-${initialAmount ?? ""}`}
      initialBooking={booking}
      initialAmount={initialAmount}
      onClose={onClose}
      onBookingUpdated={onBookingUpdated}
      onViewReceipt={onViewReceipt}
    />
  );
}

function GPayPaymentModalContent({
  initialBooking,
  initialAmount,
  onClose,
  onBookingUpdated,
  onViewReceipt,
}: {
  initialBooking: Booking;
  initialAmount?: string;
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
      ? parsedInitial.toFixed(2)
      : summary?.gpay_instructions?.suggested_amount ||
          summary?.submittable_balance ||
          initialBooking.total_amount;
  });
  const [senderPhone, setSenderPhone] = useState(
    () => initialBooking.payments?.[0]?.sender_phone || ""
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const summary = activeBooking.payment_summary;
  const gpay = summary?.gpay_instructions;
  const payments = activeBooking.payments ?? [];
  const submittableBalance = Number(summary?.submittable_balance ?? activeBooking.total_amount ?? 0);
  const remainingBalance = Number(summary?.remaining_balance ?? activeBooking.total_amount ?? 0);
  const verifiedPaid = Number(summary?.verified_paid_amount ?? 0);
  const pendingVerification = Number(summary?.pending_verification_amount ?? 0);
  const totalAmount = Number(activeBooking.total_amount ?? 0);

  const liveUpiUri = useMemo(() => {
    if (!gpay?.receiver_upi_id) return "";
    return buildClientUpiUri(
      gpay.receiver_upi_id,
      gpay.receiver_name || activeBooking.agency_name_snapshot || "Agency",
      amountInr,
      activeBooking.booking_ref
    );
  }, [activeBooking, gpay, amountInr]);

  const copyValue = async (key: string, value: string) => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleProofUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingProof(true);
    setFormError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post<{ image_url: string }>("/payments/upload-proof/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setProofImageUrl(res.data.image_url);
    } catch (err) {
      setFormError(extractApiError(err, "Could not upload payment screenshot."));
    } finally {
      setUploadingProof(false);
    }
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{
        detail: string;
        payment: PaymentRecord;
        booking: Booking;
      }>(`/bookings/${activeBooking.id}/payments/submit/`, {
        amount_inr: amountInr.trim(),
        sender_phone: senderPhone.trim(),
        sender_upi_id: senderUpiId.trim(),
        utr_number: utrNumber.replace(/[\s-]/g, ""),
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

      queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["agency-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["agency-payments"] });
      queryClient.invalidateQueries({ queryKey: ["booking-receipt", res.booking.id] });
      onBookingUpdated?.(res.booking);
    },
    onError: (err) => {
      setFormError(extractApiError(err, "Could not submit payment proof."));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError("");

    const numericAmt = Number(amountInr);
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      setFormError("Enter a valid INR transfer amount.");
      return;
    }
    if (numericAmt > submittableBalance + 0.001) {
      setFormError(`Amount cannot exceed remaining balance (${formatINR(submittableBalance)}).`);
      return;
    }
    const cleanedUtr = utrNumber.replace(/[\s-]/g, "");
    if (!/^\d{12}$/.test(cleanedUtr)) {
      setFormError("Enter the exact 12-digit UPI Transaction ID (UTR) from Google Pay.");
      return;
    }

    submitMutation.mutate();
  };

  const progressPct =
    totalAmount > 0 ? Math.min(100, Math.round((verifiedPaid / totalAmount) * 100)) : 0;
  const pendingPct =
    totalAmount > 0
      ? Math.min(100 - progressPct, Math.round((pendingVerification / totalAmount) * 100))
      : 0;

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
        onClick={onClose}
      >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gpay-modal-title"
        className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-card shadow-2xl sm:max-w-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4">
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

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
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

          {/* Success confirmation banner after submitting an installment */}
          {justSubmitted && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-700/25 bg-emerald-50/80 p-3.5 text-xs text-emerald-900 dark:border-emerald-400/25 dark:bg-[#192821] dark:text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <div className="space-y-0.5">
                <p className="font-medium">
                  Installment #{justSubmitted.installment_number} ({formatINR(justSubmitted.amount_inr)}) submitted · UTR{" "}
                  <span className="font-mono">{justSubmitted.utr_number}</span>
                </p>
                <p className="text-emerald-800 dark:text-emerald-300">
                  {submittableBalance > 0
                    ? `You still have ${formatINR(submittableBalance)} remaining to transfer. Submit your next split installment below or later from My Travel Plans.`
                    : "Full booking amount submitted! Once the agency verifies receipt in Google Pay, your trip confirms and your official receipt unlocks automatically."}
                </p>
              </div>
            </div>
          )}

          {/* Split-payment daily UPI cap advisory */}
          {summary?.needs_split && submittableBalance > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-700/25 bg-amber-50/75 p-3.5 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-[#2A2316] dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>
                Indian banks cap single UPI transfers at{" "}
                <strong className="font-mono font-medium">₹1,00,000 / day</strong>. Split this
                booking into multiple Google Pay transfers (for example{" "}
                <span className="font-mono">₹1,00,000</span> now and the remaining balance next) —
                each installment is tracked against{" "}
                <span className="font-mono">{activeBooking.booking_ref}</span>.
              </span>
            </div>
          )}

          {/* Previous Installments History (if any) */}
          {payments.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-secondary">
                Submitted installments ({payments.length})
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
                      UTR {p.utr_number} · From {p.sender_phone} → {p.receiver_phone}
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

          {/* Payee Details + QR + Submission Form (only when balance remains submittable) */}
          {submittableBalance > 0 ? (
            <>
              {/* Step 1: Transfer via Google Pay */}
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-line bg-card p-4 sm:grid-cols-12">
                <div className="space-y-3 sm:col-span-7">
                  <div className="flex items-center gap-2 text-xs font-medium text-ink">
                    <Smartphone className="h-4 w-4 text-accent-link" strokeWidth={1.5} />
                    <span>Step 1 · Send via Google Pay to agency</span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">Receiver (Agency)</p>
                        <p className="truncate font-medium text-ink">
                          {gpay?.receiver_name || activeBooking.agency_name_snapshot}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">Agency Google Pay number</p>
                        <p className="font-mono font-medium tabular-nums text-ink">
                          {gpay?.receiver_phone || activeBooking.agency_phone || "Contact agency"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          copyValue(
                            "phone",
                            gpay?.receiver_phone || activeBooking.agency_phone || ""
                          )
                        }
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line bg-card px-2 text-[11px] font-medium text-ink hover:bg-elevated"
                      >
                        {copiedField === "phone" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.5} />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        )}
                        <span>{copiedField === "phone" ? "Copied" : "Copy"}</span>
                      </button>
                    </div>

                    {gpay?.receiver_upi_id && (
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-[11px] text-ink-muted">Agency UPI ID</p>
                          <p className="truncate font-mono font-medium text-ink">
                            {gpay.receiver_upi_id}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyValue("upi", gpay.receiver_upi_id)}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line bg-card px-2 text-[11px] font-medium text-ink hover:bg-elevated"
                        >
                          {copiedField === "upi" ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.5} />
                          ) : (
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                          )}
                          <span>{copiedField === "upi" ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">Add note in Google Pay</p>
                        <p className="font-mono font-medium text-ink">
                          {activeBooking.booking_ref}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyValue("ref", activeBooking.booking_ref)}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line bg-card px-2 text-[11px] font-medium text-ink hover:bg-elevated"
                      >
                        {copiedField === "ref" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.5} />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        )}
                        <span>{copiedField === "ref" ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>

                  {liveUpiUri && (
                    <a
                      href={liveUpiUri}
                      className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-control bg-subtle px-3 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-elevated sm:hidden"
                    >
                      <span>Open Google Pay / UPI app</span>
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </a>
                  )}
                </div>

                {/* Dynamic UPI QR Panel */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-subtle/40 p-4 text-center sm:col-span-5">
                  {liveUpiUri ? (
                    <>
                      <div className="rounded-xl bg-white p-3 shadow-sm">
                        <QRCodeSVG value={liveUpiUri} size={140} level="M" />
                      </div>
                      <p className="mt-2.5 font-mono text-xs font-medium tabular-nums text-ink">
                        Scan to pay {formatINR(Number(amountInr) || 0)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-muted">
                        Works with Google Pay, PhonePe &amp; Paytm
                      </p>
                    </>
                  ) : (
                    <div className="space-y-1.5 px-2">
                      <p className="text-xs font-medium text-ink">Pay via GPay phone number</p>
                      <p className="text-[11px] leading-relaxed text-ink-muted">
                        Open Google Pay → <strong>Pay phone number</strong> → paste{" "}
                        <span className="font-mono text-ink">
                          {gpay?.receiver_phone || activeBooking.agency_phone}
                        </span>{" "}
                        and transfer{" "}
                        <span className="font-mono text-ink">
                          {formatINR(Number(amountInr) || 0)}
                        </span>
                        .
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Step 2: Submit Transfer Proof */}
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-line pt-4">
                <p className="text-xs font-medium text-ink">
                  Step 2 · Submit your Google Pay transaction details
                </p>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-700/25 bg-red-50/80 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                  >
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="pay-amt" className="block text-xs font-medium text-ink-secondary">
                      Amount transferred (₹) *
                    </label>
                    <input
                      id="pay-amt"
                      type="number"
                      required
                      min={1}
                      max={submittableBalance}
                      step="0.01"
                      value={amountInr}
                      onChange={(e) => setAmountInr(e.target.value)}
                      className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 font-mono text-sm tabular-nums text-ink focus:border-accent focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {submittableBalance > 100000 && (
                        <button
                          type="button"
                          onClick={() => setAmountInr("100000.00")}
                          className="rounded border border-line bg-subtle px-2 py-0.5 font-mono text-[11px] text-ink-secondary hover:text-ink"
                        >
                          ₹1,00,000 cap
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setAmountInr(submittableBalance.toFixed(2))}
                        className="rounded border border-line bg-subtle px-2 py-0.5 font-mono text-[11px] text-ink-secondary hover:text-ink"
                      >
                        Full balance ({formatINR(submittableBalance)})
                      </button>
                    </div>
                    {Number(amountInr) > 0 && Number(amountInr) <= submittableBalance + 0.001 && (
                      <p className="font-mono text-[11px] tabular-nums text-ink-secondary">
                        After this transfer → remaining due:{" "}
                        <span className="font-medium text-ink">
                          {formatINR(Math.max(0, submittableBalance - Number(amountInr)))}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="pay-utr" className="block text-xs font-medium text-ink-secondary">
                      12-digit GPay UPI Transaction ID (UTR) *
                    </label>
                    <input
                      id="pay-utr"
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={16}
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      placeholder="e.g., 434812908765"
                      className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 font-mono text-sm tabular-nums text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                    />
                    <p className="text-[11px] text-ink-muted">
                      Shown under &quot;UPI transaction ID&quot; in your Google Pay receipt
                    </p>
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
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="pay-note" className="block text-xs font-medium text-ink-secondary">
                      Note for agency (optional)
                    </label>
                    <input
                      id="pay-note"
                      type="text"
                      maxLength={280}
                      value={touristNote}
                      onChange={(e) => setTouristNote(e.target.value)}
                      placeholder="e.g., Split transfer #1 from family GPay"
                      className="min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-ink-secondary">
                      GPay screenshot (optional)
                    </span>
                    <div className="flex items-center gap-2.5">
                      <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-control bg-card px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle">
                        <ImagePlus className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                        <span>{uploadingProof ? "Uploading..." : "Attach screenshot"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingProof}
                          className="hidden"
                          onChange={handleProofUpload}
                        />
                      </label>
                      {proofImageUrl && (
                        <span className="font-mono text-xs text-emerald-700 dark:text-emerald-300">
                          Attached
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-10 rounded-lg border border-control bg-card px-4 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                  >
                    Pay later from My Plans
                  </button>
                  <button
                    type="submit"
                    disabled={submitMutation.isPending || uploadingProof}
                    className="min-h-10 rounded-lg bg-accent px-5 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50"
                  >
                    {submitMutation.isPending
                      ? "Submitting..."
                      : `Submit ${formatINR(Number(amountInr) || 0)} payment proof`}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-subtle/50 p-6 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" strokeWidth={1.5} />
              <div className="space-y-1">
                <p className="text-sm font-medium text-ink">
                  {summary?.payment_state === "PAID"
                    ? "Booking fully paid & confirmed"
                    : "Full amount submitted for agency verification"}
                </p>
                <p className="text-xs text-ink-secondary">
                  {summary?.payment_state === "PAID"
                    ? "Your official BharatYatra payment receipt is ready."
                    : "As soon as the agency confirms receipt in Google Pay, your booking status will move to Will Begin and your receipt will be issued."}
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
      </div>
    </div>
    </Portal>
  );
}
