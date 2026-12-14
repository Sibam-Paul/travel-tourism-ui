// src/features/tourist/PaymentReceiptModal.tsx
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Printer, X } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/formatters";
import { Portal } from "@/components/Portal";
import type { BookingReceipt } from "@/types";

interface PaymentReceiptModalProps {
  bookingId: number | null;
  onClose: () => void;
}

function escapeHtml(val: string | number | null | undefined): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatReceiptDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function printReceiptPdf(receipt: BookingReceipt) {
  const win = window.open("", "_blank", "width=840,height=960");
  if (!win) {
    window.print();
    return;
  }

  const installmentsRows =
    receipt.installments.length > 0
      ? receipt.installments
          .map(
            (inst) => `
          <tr>
            <td>#${escapeHtml(inst.installment_number)}</td>
            <td class="mono">${escapeHtml(inst.receipt_number || "—")}</td>
            <td class="mono">${escapeHtml(inst.utr_number)}</td>
            <td class="mono">${escapeHtml(inst.sender_phone)} &rarr; ${escapeHtml(inst.receiver_phone)}</td>
            <td>${escapeHtml(formatReceiptDateTime(inst.verified_at))}</td>
            <td class="right mono">${escapeHtml(formatINR(inst.amount_inr))}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="6" style="color:#666;">Settled under legacy booking confirmation (${escapeHtml(receipt.booking_ref)})</td></tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Payment Receipt ${escapeHtml(receipt.receipt_number)} — BharatYatra</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #161513; background: #fff; margin: 0; padding: 36px; line-height: 1.5; }
    .sheet { max-width: 740px; margin: 0 auto; border: 1px solid #d6d0c4; border-radius: 12px; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #e5dfd3; padding-bottom: 20px; }
    .brand { font-family: Georgia, serif; font-size: 26px; margin: 0; }
    .sub { color: #6b6459; font-size: 12px; margin-top: 4px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 600; background: #e8f5ee; color: #166534; border: 1px solid #bbf7d0; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px; padding-bottom: 20px; border-bottom: 1px solid #e5dfd3; font-size: 13px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b6459; margin-bottom: 4px; }
    h4 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #6b6459; margin: 22px 0 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #ece7dd; }
    th { color: #6b6459; font-weight: 600; font-size: 11px; }
    .right { text-align: right; }
    .totals { margin-top: 16px; margin-left: auto; width: 320px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; padding: 4px 0; }
    .totals-final { border-top: 1px solid #161513; margin-top: 8px; padding-top: 8px; font-weight: 700; font-size: 15px; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #e5dfd3; font-size: 11px; color: #6b6459; display: flex; justify-content: space-between; }
    @media print { body { padding: 0; } .sheet { border: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="brand">BharatYatra</h1>
        <div class="sub">Official Travel Payment Receipt</div>
      </div>
      <div class="right">
        <span class="badge">${escapeHtml(receipt.payment_state === "PAID" ? "PAID IN FULL" : "PARTIAL PAYMENT VERIFIED")}</span>
        <div class="mono" style="margin-top:8px;"><strong>${escapeHtml(receipt.receipt_number)}</strong></div>
        <div class="sub">Issued: ${escapeHtml(formatReceiptDateTime(receipt.issued_at))}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <div class="label">Billed To (Traveler)</div>
        <div><strong>${escapeHtml(receipt.tourist.full_name)}</strong></div>
        <div class="mono">${escapeHtml(receipt.tourist.email)}</div>
        <div class="mono">${escapeHtml(receipt.tourist.phone || "—")}</div>
      </div>
      <div>
        <div class="label">Received By (Tour Operator)</div>
        <div><strong>${escapeHtml(receipt.agency.name)}</strong></div>
        <div class="mono">GPay: ${escapeHtml(receipt.agency.gpay_phone || receipt.agency.phone)}</div>
        ${receipt.agency.upi_id ? `<div class="mono">UPI: ${escapeHtml(receipt.agency.upi_id)}</div>` : ""}
        <div class="mono">${escapeHtml(receipt.agency.contact_email)}</div>
      </div>
    </div>

    <h4>Trip Summary · Ref ${escapeHtml(receipt.booking_ref)}</h4>
    <table>
      <tbody>
        <tr>
          <td><strong>${escapeHtml(receipt.trip.package_title)}</strong> (${escapeHtml(receipt.trip.destination_name)})</td>
          <td class="mono right">${escapeHtml(receipt.trip.days)}D / ${escapeHtml(receipt.trip.nights)}N · ${escapeHtml(receipt.trip.num_travelers)} traveler(s) · ${escapeHtml(receipt.trip.selected_food)}</td>
        </tr>
        <tr>
          <td>Scheduled dates</td>
          <td class="mono right">${escapeHtml(formatDate(receipt.trip.start_date))} &rarr; ${escapeHtml(formatDate(receipt.trip.end_date))}</td>
        </tr>
      </tbody>
    </table>

    <h4>Verified Google Pay / UPI Installments</h4>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Receipt ID</th>
          <th>UTR</th>
          <th>Sender &rarr; Receiver</th>
          <th>Verified On</th>
          <th class="right">Amount</th>
        </tr>
      </thead>
      <tbody>${installmentsRows}</tbody>
    </table>

    <div class="totals">
      <div class="totals-row"><span>Base (${escapeHtml(formatINR(receipt.money_breakdown.base_price_per_person))} &times; ${escapeHtml(receipt.trip.num_travelers)})</span><span class="mono">${escapeHtml(formatINR(Number(receipt.money_breakdown.base_price_per_person) * receipt.trip.num_travelers))}</span></div>
      ${Number(receipt.money_breakdown.food_surcharge_per_person) > 0 ? `<div class="totals-row"><span>Non-Veg surcharge</span><span class="mono">${escapeHtml(formatINR(Number(receipt.money_breakdown.food_surcharge_per_person) * receipt.trip.num_travelers))}</span></div>` : ""}
      <div class="totals-row"><span>Subtotal</span><span class="mono">${escapeHtml(formatINR(receipt.money_breakdown.subtotal_amount))}</span></div>
      <div class="totals-row"><span>GST (${escapeHtml(receipt.money_breakdown.gst_rate_pct)}%)</span><span class="mono">${escapeHtml(formatINR(receipt.money_breakdown.tax_amount))}</span></div>
      <div class="totals-row totals-final"><span>Total Booking Value</span><span class="mono">${escapeHtml(formatINR(receipt.money_breakdown.total_amount))}</span></div>
      <div class="totals-row" style="color:#166534;"><span>Verified Paid</span><span class="mono">${escapeHtml(formatINR(receipt.money_breakdown.verified_paid_amount))}</span></div>
      <div class="totals-row"><span>Remaining Balance</span><span class="mono">${escapeHtml(formatINR(receipt.money_breakdown.remaining_balance))}</span></div>
    </div>

    <div class="footer">
      <span>Computer-generated receipt verified by ${escapeHtml(receipt.agency.name)}.</span>
      <span class="mono">${escapeHtml(receipt.booking_ref)}</span>
    </div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function PaymentReceiptModal({ bookingId, onClose }: PaymentReceiptModalProps) {
  useEffect(() => {
    if (!bookingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [bookingId, onClose]);

  const { data: receipt, isLoading, isError, error } = useQuery({
    queryKey: ["booking-receipt", bookingId],
    enabled: Boolean(bookingId),
    queryFn: async () => {
      const res = await api.get<BookingReceipt>(`/bookings/${bookingId}/receipt/`);
      return res.data;
    },
  });

  if (!bookingId) return null;

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
        onClick={onClose}
      >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-modal-title"
        className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-card shadow-2xl sm:max-w-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-accent-link">BharatYatra Payment Receipt</p>
            <h3
              id="receipt-modal-title"
              className="mt-0.5 font-mono text-lg font-medium tabular-nums text-ink"
            >
              {receipt?.receipt_number || "Loading receipt..."}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {receipt && (
              <button
                type="button"
                onClick={() => printReceiptPdf(receipt)}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
              >
                <Printer className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="sm:hidden">PDF</span>
                <span className="hidden sm:inline">Print / Save PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
            >
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
          {isLoading ? (
            <div className="space-y-3">
              <div className="h-20 rounded-xl bg-subtle" />
              <div className="h-32 rounded-xl bg-subtle" />
            </div>
          ) : isError || !receipt ? (
            <div
              role="alert"
              className="rounded-xl border border-red-700/25 bg-red-50/80 p-4 text-xs text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
            >
              {extractApiError(error, "Could not load payment receipt.")}
            </div>
          ) : (
            <div className="space-y-5 text-xs">
              {/* Verification Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-700/25 bg-emerald-50/80 px-4 py-3 text-emerald-900 dark:border-emerald-400/25 dark:bg-[#192821] dark:text-emerald-200">
                <span className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  {receipt.payment_state === "PAID"
                    ? "Payment verified & settled in full"
                    : "Partial payment verified"}
                </span>
                <span className="font-mono tabular-nums text-emerald-800 dark:text-emerald-300">
                  Issued {formatReceiptDateTime(receipt.issued_at)}
                </span>
              </div>

              {/* Parties */}
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-line bg-subtle/40 p-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-ink-muted">Traveler (Sender)</p>
                  <p className="text-sm font-medium text-ink">{receipt.tourist.full_name}</p>
                  <p className="break-all font-mono text-ink-secondary">{receipt.tourist.email}</p>
                  {receipt.tourist.phone && (
                    <p className="font-mono tabular-nums text-ink-muted">{receipt.tourist.phone}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-ink-muted">Tour Operator (Receiver)</p>
                  <p className="text-sm font-medium text-ink">{receipt.agency.name}</p>
                  <p className="font-mono tabular-nums text-ink-secondary">
                    GPay: {receipt.agency.gpay_phone || receipt.agency.phone}
                  </p>
                  {receipt.agency.upi_id && (
                    <p className="font-mono text-ink-muted">UPI: {receipt.agency.upi_id}</p>
                  )}
                </div>
              </div>

              {/* Trip Summary */}
              <div className="space-y-1 border-t border-line pt-4">
                <p className="text-[11px] font-medium text-ink-muted">
                  Booking {receipt.booking_ref}
                </p>
                <p className="font-display text-xl text-ink">{receipt.trip.package_title}</p>
                <p className="font-mono tabular-nums text-ink-secondary">
                  {receipt.trip.destination_name} · {receipt.trip.days}D/{receipt.trip.nights}N ·{" "}
                  {formatDate(receipt.trip.start_date)} → {formatDate(receipt.trip.end_date)} ·{" "}
                  {receipt.trip.num_travelers} traveler(s) · {receipt.trip.selected_food}
                </p>
              </div>

              {/* Verified Installments */}
              <div className="space-y-2 border-t border-line pt-4">
                <p className="font-medium text-ink">Verified transfers</p>
                {receipt.installments.length === 0 ? (
                  <p className="rounded-lg bg-subtle px-3.5 py-2.5 text-ink-secondary">
                    Confirmed under legacy settlement ({receipt.booking_ref}).
                  </p>
                ) : (
                  <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                    {receipt.installments.map((inst) => (
                      <div
                        key={inst.installment_number}
                        className="flex flex-wrap items-center justify-between gap-2 bg-card px-3.5 py-2.5"
                      >
                        <div className="space-y-0.5">
                          <p className="font-mono font-medium text-ink">
                            #{inst.installment_number} · UTR {inst.utr_number}
                          </p>
                          <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                            {inst.sender_phone} → {inst.receiver_phone} ·{" "}
                            {formatReceiptDateTime(inst.verified_at)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-sm font-medium tabular-nums text-ink">
                            {formatINR(inst.amount_inr)}
                          </p>
                          <p className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                            {inst.receipt_number}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Itemized Money Breakdown */}
              <div className="space-y-1.5 border-t border-line pt-4">
                <div className="flex justify-between text-ink-secondary">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-ink">
                    {formatINR(receipt.money_breakdown.subtotal_amount)}
                  </span>
                </div>
                <div className="flex justify-between text-ink-secondary">
                  <span>GST ({receipt.money_breakdown.gst_rate_pct}%)</span>
                  <span className="font-mono tabular-nums text-ink">
                    {formatINR(receipt.money_breakdown.tax_amount)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-line pt-2 text-sm font-medium text-ink">
                  <span>Total booking value</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(receipt.money_breakdown.total_amount)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                  <span>Verified paid</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatINR(receipt.money_breakdown.verified_paid_amount)}
                  </span>
                </div>
                <div className="flex justify-between text-ink-secondary">
                  <span>Remaining balance</span>
                  <span className="font-mono tabular-nums text-ink">
                    {formatINR(receipt.money_breakdown.remaining_balance)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
    </Portal>
  );
}
