// src/components/PaymentDetailsFields.tsx
import type { PaymentProvider } from "@/types";

export interface PaymentDetailsDraft {
  preferred_payment_provider: PaymentProvider;
  gpay_phone: string;
  upi_id: string;
  upi_display_name: string;
  razorpay_account_id: string;
  razorpay_key_id: string;
}

interface PaymentDetailsFieldsProps {
  value: PaymentDetailsDraft;
  onChange: (next: PaymentDetailsDraft) => void;
  fallbackPhone?: string;
  fallbackName?: string;
  disabled?: boolean;
  idPrefix?: string;
}

const INPUT_CLS =
  "min-h-10 w-full rounded-lg border border-control bg-input px-3 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none disabled:opacity-60";

const LABEL_CLS = "block text-xs font-medium text-ink-secondary";

export function PaymentDetailsFields({
  value,
  onChange,
  fallbackPhone,
  fallbackName,
  disabled = false,
  idPrefix = "pay",
}: PaymentDetailsFieldsProps) {
  const update = <K extends keyof PaymentDetailsDraft>(
    key: K,
    nextVal: PaymentDetailsDraft[K]
  ) => {
    onChange({ ...value, [key]: nextVal });
  };

  const segmentBtnClass = (active: boolean) =>
    `min-h-8 rounded-md px-3 py-1 text-xs font-medium transition-colors duration-150 disabled:opacity-40 ${
      active
        ? "bg-elevated text-ink ring-1 ring-line"
        : "text-ink-secondary hover:text-ink"
    }`;

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-ink">
            Payment &amp; Settlement Details (Google Pay / Razorpay)
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Used directly on tourist checkout for UPI transfers and future gateway splits.
          </p>
        </div>

        <div className="inline-flex self-start rounded-lg border border-line bg-well p-1 sm:self-auto">
          <button
            type="button"
            disabled={disabled}
            onClick={() => update("preferred_payment_provider", "DIRECT_UPI_GPAY")}
            className={segmentBtnClass(value.preferred_payment_provider === "DIRECT_UPI_GPAY")}
          >
            Google Pay / UPI
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => update("preferred_payment_provider", "RAZORPAY")}
            className={segmentBtnClass(value.preferred_payment_provider === "RAZORPAY")}
          >
            Razorpay
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor={`${idPrefix}-gpay-phone`} className={LABEL_CLS}>
            Google Pay mobile number
          </label>
          <input
            id={`${idPrefix}-gpay-phone`}
            type="tel"
            disabled={disabled}
            maxLength={25}
            value={value.gpay_phone}
            onChange={(e) => update("gpay_phone", e.target.value)}
            placeholder={
              fallbackPhone
                ? `Defaults to ${fallbackPhone} if blank`
                : "Defaults to agency phone if blank"
            }
            className={`${INPUT_CLS} mt-1.5 font-mono tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor={`${idPrefix}-upi-id`} className={LABEL_CLS}>
            UPI ID / VPA (enables QR code)
          </label>
          <input
            id={`${idPrefix}-upi-id`}
            type="text"
            disabled={disabled}
            maxLength={100}
            value={value.upi_id}
            onChange={(e) => update("upi_id", e.target.value)}
            placeholder="e.g., hornbilltours@okicici"
            className={`${INPUT_CLS} mt-1.5 font-mono`}
          />
        </div>

        <div>
          <label htmlFor={`${idPrefix}-upi-name`} className={LABEL_CLS}>
            Verified UPI payee name
          </label>
          <input
            id={`${idPrefix}-upi-name`}
            type="text"
            disabled={disabled}
            maxLength={150}
            value={value.upi_display_name}
            onChange={(e) => update("upi_display_name", e.target.value)}
            placeholder={
              fallbackName ? `Defaults to ${fallbackName}` : "Defaults to agency name"
            }
            className={`${INPUT_CLS} mt-1.5`}
          />
        </div>

        {value.preferred_payment_provider === "RAZORPAY" && (
          <>
            <div>
              <label htmlFor={`${idPrefix}-rzp-acc`} className={LABEL_CLS}>
                Razorpay Account ID (Route)
              </label>
              <input
                id={`${idPrefix}-rzp-acc`}
                type="text"
                disabled={disabled}
                maxLength={64}
                value={value.razorpay_account_id}
                onChange={(e) => update("razorpay_account_id", e.target.value)}
                placeholder="acc_..."
                className={`${INPUT_CLS} mt-1.5 font-mono`}
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-rzp-key`} className={LABEL_CLS}>
                Razorpay Key ID (optional)
              </label>
              <input
                id={`${idPrefix}-rzp-key`}
                type="text"
                disabled={disabled}
                maxLength={64}
                value={value.razorpay_key_id}
                onChange={(e) => update("razorpay_key_id", e.target.value)}
                placeholder="rzp_live_..."
                className={`${INPUT_CLS} mt-1.5 font-mono`}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
