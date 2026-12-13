// src/features/agency/AgencyPaymentsSection.tsx
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Image as ImageIcon,
  Smartphone,
  X,
  XCircle,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import { Portal } from "@/components/Portal";
import type { AgencyPaymentsResponse, Booking, PaymentRecord, PaymentStatus } from "@/types";

type PaymentFilterTab = "ALL" | "SUBMITTED" | "VERIFIED" | "REJECTED";

interface AgencyPaymentsSectionProps {
  onViewReceipt: (bookingId: number) => void;
  onOpenPaymentSettings: () => void;
}

function formatTimestamp(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function AgencyPaymentsSection({
  onViewReceipt,
  onOpenPaymentSettings,
}: AgencyPaymentsSectionProps) {
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<PaymentFilterTab>("ALL");
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [copiedUtrId, setCopiedUtrId] = useState<number | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!proofPreviewUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProofPreviewUrl(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [proofPreviewUrl]);

  const { data, isLoading } = useQuery({
    queryKey: ["agency-payments"],
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
    queryFn: async () => {
      const res = await api.get<AgencyPaymentsResponse>("/agency/payments/");
      return res.data;
    },
  });

  const invalidatePaymentQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["agency-payments"] });
    queryClient.invalidateQueries({ queryKey: ["agency-dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
    queryClient.invalidateQueries({ queryKey: ["booking-receipt"] });
  };

  const verifyMutation = useMutation({
    mutationFn: async (paymentId: number) => {
      const res = await api.patch<{
        detail: string;
        payment: PaymentRecord;
        booking: Booking;
      }>(`/agency/payments/${paymentId}/verify/`, {});
      return res.data;
    },
    onSuccess: (res) => {
      setRejectingId(null);
      setRejectReason("");
      setActionBanner({ type: "ok", text: res.detail });
      invalidatePaymentQueries();
    },
    onError: (err) => {
      setActionBanner({
        type: "err",
        text: extractApiError(err, "Could not verify payment."),
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ paymentId, reason }: { paymentId: number; reason: string }) => {
      const res = await api.patch<{
        detail: string;
        payment: PaymentRecord;
        booking: Booking;
      }>(`/agency/payments/${paymentId}/reject/`, { reason });
      return res.data;
    },
    onSuccess: (res) => {
      setRejectingId(null);
      setRejectReason("");
      setActionBanner({ type: "ok", text: res.detail });
      invalidatePaymentQueries();
    },
    onError: (err) => {
      setActionBanner({
        type: "err",
        text: extractApiError(err, "Could not reject payment."),
      });
    },
  });

  const allPayments = useMemo(() => data?.payments ?? [], [data?.payments]);
  const summary = data?.summary;

  // Keep SUBMITTED items surfaced first under ALL so pending verifications never get buried
  const filteredPayments = useMemo(() => {
    if (tab === "ALL") {
      return [...allPayments].sort((a, b) => {
        if (a.status === "SUBMITTED" && b.status !== "SUBMITTED") return -1;
        if (b.status === "SUBMITTED" && a.status !== "SUBMITTED") return 1;
        return 0;
      });
    }
    return allPayments.filter((p) => p.status === tab);
  }, [allPayments, tab]);

  const copyUtr = async (payment: PaymentRecord) => {
    if (!payment.utr_number) return;
    await navigator.clipboard.writeText(payment.utr_number);
    setCopiedUtrId(payment.id);
    setTimeout(() => setCopiedUtrId(null), 1800);
  };

  const statusBadge = (status: PaymentStatus) => {
    if (status === "VERIFIED") {
      return "border border-emerald-700/20 bg-emerald-50/75 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300";
    }
    if (status === "REJECTED") {
      return "border border-red-700/25 bg-red-50/80 text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300";
    }
    if (status === "SUBMITTED") {
      return "border border-amber-700/25 bg-amber-50/85 text-amber-900 dark:border-amber-400/25 dark:bg-[#2A2316] dark:text-amber-200";
    }
    return "border border-line bg-subtle text-ink-secondary";
  };

  const statusLabel = (status: PaymentStatus) => {
    if (status === "SUBMITTED") return "Awaiting verification";
    if (status === "VERIFIED") return "Verified";
    if (status === "REJECTED") return "Rejected";
    return "Refunded";
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-card">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="font-display text-xl font-normal tracking-tight text-ink">
              Incoming GPay Payments
            </h2>
            {(summary?.awaiting_verification_count ?? 0) > 0 && (
              <span className="rounded-md border border-amber-700/25 bg-amber-50/85 px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-amber-900 dark:border-amber-400/25 dark:bg-[#2A2316] dark:text-amber-200">
                {summary?.awaiting_verification_count} awaiting ·{" "}
                {formatINR(summary?.awaiting_verification_amount)}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">
            Match each 12-digit UTR against your Google Pay history to confirm split or full
            transfers.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPaymentSettings}
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
        >
          <Smartphone className="h-3.5 w-3.5 text-accent-link" strokeWidth={1.5} />
          <span>GPay / UPI setup</span>
        </button>
      </div>

      {/* Compact Summary + Filter Bar */}
      <div className="flex flex-col justify-between gap-3 border-b border-line bg-subtle/40 px-5 py-3 sm:flex-row sm:items-center sm:px-6">
        <div
          role="tablist"
          aria-label="Filter incoming payments"
          className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-well p-1"
        >
          {(
            [
              ["ALL", "All", allPayments.length],
              ["SUBMITTED", "Awaiting review", summary?.awaiting_verification_count ?? 0],
              ["VERIFIED", "Verified", summary?.verified_count ?? 0],
              ["REJECTED", "Rejected", summary?.rejected_count ?? 0],
            ] as [PaymentFilterTab, string, number][]
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`min-h-8 shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                tab === key
                  ? "bg-elevated text-ink ring-1 ring-line"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {label}
              {count > 0 && (
                <span className="ml-1.5 font-mono tabular-nums text-ink-muted">{count}</span>
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-ink-secondary">
          <span>
            Verified:{" "}
            <strong className="font-medium text-emerald-700 dark:text-emerald-300">
              {formatINR(summary?.verified_total_amount)}
            </strong>
          </span>
          <span>
            Pending:{" "}
            <strong className="font-medium text-amber-800 dark:text-amber-300">
              {formatINR(summary?.awaiting_verification_amount)}
            </strong>
          </span>
        </div>
      </div>

      {actionBanner && (
        <div
          role={actionBanner.type === "err" ? "alert" : "status"}
          className={`flex items-center justify-between gap-2 border-b px-5 py-3 text-xs font-medium sm:px-6 ${
            actionBanner.type === "ok"
              ? "border-emerald-700/20 bg-emerald-50/80 text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300"
              : "border-red-700/20 bg-red-50/80 text-red-800 dark:border-red-400/20 dark:bg-[#291B1A] dark:text-red-300"
          }`}
        >
          <span>{actionBanner.text}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            aria-label="Dismiss payment notification"
            className="inline-flex h-7 w-7 items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Payment Ledger Rows */}
      {isLoading ? (
        <div className="space-y-3 p-5">
          <div className="h-16 rounded-xl bg-subtle" />
        </div>
      ) : filteredPayments.length === 0 ? (
        <div className="p-8 text-center text-xs text-ink-muted">
          {tab === "ALL"
            ? "No Google Pay transfers submitted yet. Tourist UTR proofs appear here as soon as guests pay."
            : `No ${statusLabel(tab as PaymentStatus).toLowerCase()} payments right now.`}
        </div>
      ) : (
        <div className="divide-y divide-line">
          {filteredPayments.map((p) => {
            const isRejectingThis = rejectingId === p.id;
            const isMutating =
              (verifyMutation.isPending && verifyMutation.variables === p.id) ||
              (rejectMutation.isPending && rejectMutation.variables?.paymentId === p.id);

            return (
              <div key={p.id} className="space-y-3 p-5 sm:px-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  {/* Left: Booking & Sender -> Receiver GPay Trace */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium tabular-nums text-ink-secondary">
                        {p.booking_ref}
                      </span>
                      <span className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink-secondary">
                        Installment #{p.installment_number}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusBadge(
                          p.status
                        )}`}
                      >
                        {statusLabel(p.status)}
                      </span>
                      {p.receipt_number && (
                        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                          {p.receipt_number}
                        </span>
                      )}
                    </div>

                    <p className="truncate text-sm font-medium text-ink">
                      {p.sender_name || "Tourist"} ·{" "}
                      <span className="font-normal text-ink-secondary">{p.package_title}</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-ink-muted">
                      <span>
                        From:{" "}
                        <span className="text-ink">
                          {p.sender_phone}
                          {p.sender_upi_id ? ` (${p.sender_upi_id})` : ""}
                        </span>
                      </span>
                      <span>
                        To:{" "}
                        <span className="text-ink">
                          {p.receiver_phone}
                          {p.receiver_upi_id ? ` · ${p.receiver_upi_id}` : ""}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => copyUtr(p)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-line bg-subtle px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-ink transition-colors duration-150 hover:border-control"
                        title="Copy 12-digit UTR"
                      >
                        <span>UTR {p.utr_number}</span>
                        {copiedUtrId === p.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.5} />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} />
                        )}
                      </button>

                      {p.proof_image_url && (
                        <button
                          type="button"
                          onClick={() => setProofPreviewUrl(p.proof_image_url)}
                          className="inline-flex items-center gap-1 rounded-md border border-line bg-card px-2.5 py-1 text-xs font-medium text-accent-link transition-colors duration-150 hover:bg-subtle"
                        >
                          <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>View screenshot</span>
                        </button>
                      )}

                      <span className="font-mono text-[11px] text-ink-muted">
                        Submitted {formatTimestamp(p.submitted_at)}
                      </span>
                    </div>

                    {p.tourist_note && (
                      <p className="text-xs text-ink-secondary">
                        <span className="font-medium text-ink">Guest note:</span> {p.tourist_note}
                      </p>
                    )}

                    {p.status === "REJECTED" && p.rejection_reason && (
                      <p className="text-xs text-red-700 dark:text-red-300">
                        <span className="font-medium">Rejected reason:</span> {p.rejection_reason}
                      </p>
                    )}
                  </div>

                  {/* Right: Amount & Verification Controls */}
                  <div className="flex flex-col items-start gap-2.5 border-t border-line pt-3 lg:items-end lg:border-t-0 lg:pt-0">
                    <div className="lg:text-right">
                      <p className="font-mono text-lg font-medium tabular-nums text-ink">
                        {formatINR(p.amount_inr)}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                        of {formatINR(p.booking_total_amount)} trip total
                      </p>
                    </div>

                    {p.status === "SUBMITTED" && !isRejectingThis && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => verifyMutation.mutate(p.id)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>{isMutating ? "Verifying..." : "Verify & confirm"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => {
                            setRejectingId(p.id);
                            setRejectReason("");
                            setActionBanner(null);
                          }}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-700/25 bg-red-50/75 px-3 py-1.5 text-xs font-medium text-red-800 transition-colors duration-150 hover:bg-red-100/80 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
                        >
                          <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}

                    {p.status === "VERIFIED" && (
                      <button
                        type="button"
                        onClick={() => onViewReceipt(p.booking_id)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                      >
                        <FileText className="h-3.5 w-3.5 text-accent-link" strokeWidth={1.5} />
                        <span>View receipt</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Rejection Reason Form */}
                {isRejectingThis && (
                  <div className="flex flex-col gap-2 rounded-xl border border-red-700/25 bg-red-50/60 p-3 sm:flex-row sm:items-center dark:border-red-400/25 dark:bg-[#291B1A]">
                    <input
                      type="text"
                      maxLength={280}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Reason shown to tourist (e.g., UTR not received in GPay yet)"
                      className="min-h-9 flex-1 rounded-lg border border-control bg-input px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isMutating || !rejectReason.trim()}
                        onClick={() =>
                          rejectMutation.mutate({
                            paymentId: p.id,
                            reason: rejectReason.trim(),
                          })
                        }
                        className="min-h-9 rounded-lg bg-red-700 px-3.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                      >
                        {isMutating ? "Rejecting..." : "Confirm reject"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingId(null);
                          setRejectReason("");
                        }}
                        className="min-h-9 rounded-lg border border-control bg-card px-3 text-xs font-medium text-ink hover:bg-subtle"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* GPay Screenshot Lightbox */}
      {proofPreviewUrl && (
        <Portal>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Payment screenshot preview"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            onClick={() => setProofPreviewUrl(null)}
          >
            <div
              className="relative max-h-[90dvh] max-w-xl overflow-hidden rounded-2xl border border-line bg-card p-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-2 flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-medium text-ink">Tourist GPay Payment Proof</span>
                <button
                  type="button"
                  onClick={() => setProofPreviewUrl(null)}
                  aria-label="Close screenshot"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-subtle hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
              <img
                src={proofPreviewUrl}
                alt="Submitted Google Pay payment screenshot"
                className="max-h-[78dvh] w-full rounded-xl bg-subtle object-contain"
              />
            </div>
          </div>
        </Portal>
      )}
    </section>
  );
}
