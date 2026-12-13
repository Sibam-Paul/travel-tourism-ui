import type { FoodChoice, FoodOption } from "@/types";

interface FoodBadgeProps {
  value: FoodChoice | FoodOption;
}

export function FoodBadge({ value }: FoodBadgeProps) {
  if (value === "VEG") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-700/20 bg-emerald-50/70 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300">
        <span
          className="h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300"
          aria-hidden="true"
        />
        Pure Veg
      </span>
    );
  }

  if (value === "NON_VEG") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-red-700/20 bg-red-50/70 px-2 py-0.5 text-xs font-medium text-red-800 dark:border-red-400/20 dark:bg-[#291B1A] dark:text-red-300">
        <span
          className="h-1.5 w-1.5 rounded-full bg-red-700 dark:bg-red-300"
          aria-hidden="true"
        />
        Non-Veg
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300" />
        <span className="h-1.5 w-1.5 rounded-full bg-red-700 dark:bg-red-300" />
      </span>
      Veg &amp; Non-Veg
    </span>
  );
}
