import type { FoodChoice, FoodOption } from "@/types";

interface FoodBadgeProps {
  value: FoodChoice | FoodOption;
}

export function FoodBadge({ value }: FoodBadgeProps) {
  if (value === "VEG") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300">
        <span className="h-2 w-2 rounded-full bg-emerald-700 dark:bg-emerald-300" aria-hidden="true" />
        Pure Veg
      </span>
    );
  }

  if (value === "NON_VEG") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300">
        <span className="h-2 w-2 rounded-full bg-red-700 dark:bg-red-300" aria-hidden="true" />
        Non-Veg
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:border-amber-700/60 dark:bg-[#2A2316] dark:text-amber-300">
      <span className="h-2 w-2 rounded-full bg-emerald-700 dark:bg-emerald-300" aria-hidden="true" />
      <span className="h-2 w-2 rounded-full bg-red-700 dark:bg-red-300" aria-hidden="true" />
      Veg &amp; Non-Veg
    </span>
  );
}
