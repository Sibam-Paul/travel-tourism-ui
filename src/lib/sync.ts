// src/lib/sync.ts
import type { QueryClient } from "@tanstack/react-query";

export type SyncDomain =
  | "BOOKING_MUTATION"
  | "PAYMENT_MUTATION"
  | "AGENCY_PROFILE_MUTATION"
  | "CATALOG_MUTATION"
  | "ADMIN_USER_MUTATION";

const DOMAIN_QUERY_KEYS: Record<SyncDomain, string[][]> = {
  BOOKING_MUTATION: [
    ["my-bookings"],
    ["agency-dashboard"],
    ["agency-payments"],
    ["booking-receipt"],
    ["admin-overview"],
  ],
  PAYMENT_MUTATION: [
    ["my-bookings"],
    ["agency-payments"],
    ["agency-dashboard"],
    ["booking-receipt"],
    ["admin-overview"],
  ],
  AGENCY_PROFILE_MUTATION: [
    ["agency-payment-settings"],
    ["agency-dashboard"],
    ["my-bookings"],
    ["admin-catalog-summary"],
  ],
  CATALOG_MUTATION: [
    ["admin-catalog-summary"],
    ["admin-overview"],
    ["destinations"],
    ["destination-packages"],
    ["packages"],
    ["agency-plans"],
    ["agency-my-packages"],
    ["agency-dashboard"],
  ],
  ADMIN_USER_MUTATION: [
    ["admin-users"],
    ["admin-users-summary"],
    ["admin-overview"],
    ["admin-catalog-summary"],
    ["admin-agencies"],
  ],
};

/**
 * Soft-refreshes every active view impacted by a user mutation without a hard reload.
 */
export async function softRefresh(queryClient: QueryClient, domain: SyncDomain) {
  const keys = DOMAIN_QUERY_KEYS[domain];
  await Promise.all(
    keys.map((queryKey) =>
      queryClient.invalidateQueries({ queryKey, refetchType: "active" })
    )
  );
}
