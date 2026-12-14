// src/lib/selectOptions.ts
import type { AppSelectOption } from "@/components/AppSelect";

export const MONTH_NAMES = [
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
] as const;

export const BUDGET_FILTER_OPTIONS: AppSelectOption[] = [
  { value: "", label: "Any budget", shortLabel: "Budget" },
  {
    value: "under_30k",
    label: "Under ₹30,000",
    shortLabel: "< ₹30k",
    description: "Budget-friendly multi-day departures",
  },
  {
    value: "30k_45k",
    label: "₹30,000 – ₹45,000",
    shortLabel: "₹30k–45k",
    description: "Mid-range stays and curated circuits",
  },
  {
    value: "above_45k",
    label: "Above ₹45,000",
    shortLabel: "₹45k+",
    description: "Extended routes and premium properties",
  },
];

export const MEAL_FILTER_OPTIONS: AppSelectOption[] = [
  { value: "", label: "All meals", shortLabel: "Meals" },
  { value: "VEG", label: "Pure Veg", shortLabel: "Pure Veg" },
  { value: "NON_VEG", label: "Non-Veg", shortLabel: "Non-Veg" },
  { value: "BOTH", label: "Veg & Non-Veg", shortLabel: "Veg + NV" },
];

export const PLAN_FOOD_OPTIONS: AppSelectOption[] = [
  {
    value: "BOTH",
    label: "Veg & Non-Veg",
    description: "Guests choose Veg or Non-Veg at booking",
  },
  {
    value: "VEG",
    label: "Pure Veg Only",
    description: "Strictly vegetarian meal plan",
  },
  {
    value: "NON_VEG",
    label: "Non-Veg",
    description: "Includes non-vegetarian dining",
  },
];

export const MONTH_FILTER_OPTIONS: AppSelectOption[] = [
  { value: "", label: "Any month", shortLabel: "Month" },
  ...MONTH_NAMES.map((m) => ({
    value: m,
    label: m,
    shortLabel: m.slice(0, 3),
  })),
];

export const AGENCY_MANIFEST_MONTH_OPTIONS: AppSelectOption[] = [
  { value: "", label: "All months", shortLabel: "All months" },
  ...MONTH_NAMES.map((m) => ({
    value: m,
    label: m,
    shortLabel: m.slice(0, 3),
  })),
];

export const BOOKING_STATUS_OPTIONS: AppSelectOption[] = [
  { value: "", label: "All statuses", shortLabel: "All statuses" },
  { value: "PENDING_PAYMENT", label: "Pending Payment", shortLabel: "Pending Pay" },
  { value: "CONFIRMED", label: "Will Begin", shortLabel: "Will Begin" },
  { value: "ONGOING", label: "Ongoing", shortLabel: "Ongoing" },
  { value: "COMPLETED", label: "Completed", shortLabel: "Completed" },
  { value: "CANCELLED", label: "Cancelled", shortLabel: "Cancelled" },
];

export const ADMIN_USER_ROLE_OPTIONS: AppSelectOption[] = [
  { value: "", label: "All roles", shortLabel: "All roles" },
  { value: "TOURIST", label: "Tourists", shortLabel: "Tourists" },
  { value: "AGENCY", label: "Agencies", shortLabel: "Agencies" },
  { value: "ADMIN", label: "Admins", shortLabel: "Admins" },
];
