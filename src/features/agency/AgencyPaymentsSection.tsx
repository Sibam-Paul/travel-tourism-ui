// src/features/agency/AgencyPaymentsSection.tsx
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Image as ImageIcon,
  RotateCcw,
  Smartphone,
  X,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatINR } from "@/lib/formatters";
import type {
  AgencyPaymentsResponse,
  Booking,
  PaymentRecord,
  PaymentStatus,
} from "@/types";

type PaymentFilterTab = "ALL" | "VERIFIED" | "REJECTED" | "SUBMITTED";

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
  const [revertingId, setRevertingId] = useState<number | null>(null);
  const [revertReason, setRevertReason] = useState("");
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
    refetchInterval: 15_000,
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

  // Kept only for any legacy SUBMITTED items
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

  const revertMutation = useMutation({
    mutationFn: async ({
      paymentId,
      reason,
    }: {
      paymentId: number;
      reason: string;
    }) => {
      const res = await api.patch<{
        detail: string;
        payment: PaymentRecord;
        booking: Booking;
      }>(`/agency/payments/${paymentId}/reject/`, { reason });
      return res.data;
    },
    onSuccess: (res) => {
      setRevertingId(null);
      setRevertReason("");
      setActionBanner({ type: "ok", text: res.detail });
      invalidatePaymentQueries();
    },
    onError: (err) => {
      setActionBanner({
        type: "err",
        text: extractApiError(err, "Could not revert payment."),
      });
    },
  });

  const allPayments = useMemo(() => data?.payments ?? [], [data?.payments]);
  const summary = data?.summary;
  const legacyPendingCount = summary?.awaiting_verification_count ?? 0;

  const filteredPayments = useMemo(() => {
    if (tab === "ALL") return allPayments;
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

  const statusLabel = (p: PaymentRecord) => {
    if (p.status === "VERIFIED")
      return p.auto_verified ? "Auto-verified" : "Verified";
    if (p.status === "REJECTED") return "Reverted";
    if (p.status === "SUBMITTED") return "Pending";
    return "Refunded";
  };

  const tabs: [PaymentFilterTab, string, number][] = [
    ["ALL", "All", allPayments.length],
    ["VERIFIED", "Verified", summary?.verified_count ?? 0],
    ["REJECTED", "Reverted", summary?.rejected_count ?? 0],
    ...(legacyPendingCount > 0
      ? ([
          ["SUBMITTED", "Pending", legacyPendingCount],
        ] as [PaymentFilterTab, string, number][])
      : []),
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-card">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-normal tracking-tight text-ink">
              Incoming GPay Payments
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-700/20 bg-emerald-50/75 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              Auto-verified live
            </span>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">
            Tourist GPay transfers verify and deduct automatically. Inspect
            screenshots, download receipts, or revert any mismatched transfer.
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

      {/* Summary & Filter Track */}
      <div className="flex flex-col justify-between gap-3 border-b border-line bg-subtle/40 px-5 py-3 sm:flex-row sm:items-center sm:px-6">
        <div
          role="tablist"
          aria-label="Filter incoming payments"
          className="flex w-full gap-1 overflow-x-auto rounded-lg border border-line bg-well p-1 sm:inline-flex sm:w-auto"
        >
          {tabs.map(([key, label, count]) => (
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
                <span className="ml-1.5 font-mono tabular-nums text-ink-muted">
                  {count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-ink-secondary">
          <span>
            Verified collected:{" "}
            <strong className="font-medium text-emerald-700 dark:text-emerald-300">
              {formatINR(summary?.verified_total_amount)}
            </strong>
          </span>
          {(summary?.rejected_count ?? 0) > 0 && (
            <span>
              Reverted:{" "}
              <strong className="font-medium text-red-700 dark:text-red-300">
                {summary?.rejected_count}
              </strong>
            </span>
          )}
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

      {/* Payment Ledger */}
      {isLoading ? (
        <div className="space-y-3 p-5">
          <div className="h-16 rounded-xl bg-subtle" />
        </div>
      ) : filteredPayments.length === 0 ? (
        <div className="p-8 text-center text-xs text-ink-muted">
          {tab === "ALL"
            ? "No Google Pay transfers recorded yet. Payments appear here automatically as soon as guests pay."
            : "No payments in this view right now."}
        </div>
      ) : (
        <div className="divide-y divide-line">
          {filteredPayments.map((p) => {
            const isRevertingThis = revertingId === p.id;
            const canRevert =
              (p.status === "VERIFIED" || p.status === "SUBMITTED") &&
              p.booking_status !== "COMPLETED";
            const isMutating =
              (verifyMutation.isPending && verifyMutation.variables === p.id) ||
              (revertMutation.isPending &&
                revertMutation.variables?.paymentId === p.id);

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
                        {statusLabel(p)}
                      </span>
                      {p.receipt_number && (
                        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                          {p.receipt_number}
                        </span>
                      )}
                    </div>

                    <p className="truncate text-sm font-medium text-ink">
                      {p.sender_name || "Tourist"} ·{" "}
                      <span className="font-normal text-ink-secondary">
                        {p.package_title}
                      </span>
                    </p>

                    <div className="flex flex-col gap-1 font-mono text-xs tabular-nums text-ink-muted sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
                      <span className="min-w-0">
                        From:{" "}
                        <span className="break-all text-ink">
                          {p.sender_phone}
                          {p.sender_upi_id ? ` (${p.sender_upi_id})` : ""}
                        </span>
                      </span>
                      <span className="min-w-0">
                        To:{" "}
                        <span className="break-all text-ink">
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
                          <Check
                            className="h-3.5 w-3.5 text-emerald-600"
                            strokeWidth={1.5}
                          />
                        ) : (
                          <Copy
                            className="h-3.5 w-3.5 text-ink-muted"
                            strokeWidth={1.5}
                          />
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
                        Paid {formatTimestamp(p.submitted_at)}
                      </span>
                    </div>

                    {p.tourist_note && (
                      <p className="text-xs text-ink-secondary">
                        <span className="font-medium text-ink">Guest note:</span>{" "}
                        {p.tourist_note}
                      </p>
                    )}

                    {p.status === "REJECTED" && p.rejection_reason && (
                      <p className="text-xs text-red-700 dark:text-red-300">
                        <span className="font-medium">Reverted reason:</span>{" "}
                        {p.rejection_reason}
                      </p>
                    )}
                  </div>

                  {/* Right: Amount & Actions */}
                  <div className="flex flex-col items-start gap-2.5 border-t border-line pt-3 lg:items-end lg:border-t-0 lg:pt-0">
                    <div className="lg:text-right">
                      <p className="font-mono text-lg font-medium tabular-nums text-ink">
                        {formatINR(p.amount_inr)}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                        of {formatINR(p.booking_total_amount)} trip total
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {p.status === "SUBMITTED" && (
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => verifyMutation.mutate(p.id)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                        >
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            strokeWidth={1.5}
                          />
                          <span>Verify</span>
                        </button>
                      )}

                      {p.status === "VERIFIED" && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(p.booking_id)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                        >
                          <FileText
                            className="h-3.5 w-3.5 text-accent-link"
                            strokeWidth={1.5}
                          />
                          <span>View receipt</span>
                        </button>
                      )}

                      {canRevert && !isRevertingThis && (
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => {
                            setRevertingId(p.id);
                            setRevertReason("");
                            setActionBanner(null);
                          }}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors duration-150 hover:border-red-700/30 hover:text-red-700 dark:hover:text-red-300"
                          title="Revert this payment if it did not arrive in your Google Pay account"
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Revert</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Inline Mismatch Reversal Form */}
                {isRevertingThis && (
                  <div className="flex flex-col gap-2 rounded-xl border border-red-700/25 bg-red-50/60 p-3 sm:flex-row sm:items-center dark:border-red-400/25 dark:bg-[#291B1A]">
                    <input
                      type="text"
                      maxLength={280}
                      value={revertReason}
                      onChange={(e) => setRevertReason(e.target.value)}
                      placeholder="Reason for reverting (e.g., UTR not received in Google Pay statement)"
                      className="min-h-9 flex-1 rounded-lg border border-control bg-input px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isMutating || !revertReason.trim()}
                        onClick={() =>
                          revertMutation.mutate({
                            paymentId: p.id,
                            reason: revertReason.trim(),
                          })
                        }
                        className="min-h-9 rounded-lg bg-red-700 px-3.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                      >
                        {isMutating ? "Reverting..." : "Confirm revert"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRevertingId(null);
                          setRevertReason("");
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

      {/* Portaled GPay Screenshot Lightbox */}
      {proofPreviewUrl &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Payment screenshot preview"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
            onClick={() => setProofPreviewUrl(null)}
          >
            <div
              className="relative max-h-[90dvh] max-w-xl overflow-hidden rounded-2xl border border-line bg-card p-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-2 flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-medium text-ink">
                  Tourist GPay Payment Proof
                </span>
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
          </div>,
          document.body
        )}
    </section>
  );
}
