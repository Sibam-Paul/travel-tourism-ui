import type { FoodChoice, FoodOption } from "@/types";

interface FoodBadgeProps {
  value: FoodOption | FoodChoice;
}

export function FoodBadge({ value }: FoodBadgeProps) {
  if (value === "VEG") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <span className="h-2 w-2 rounded-full bg-emerald-600" />
        Pure Veg
      </span>
    );
  }

  if (value === "NON_VEG") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-200">
        <span className="h-2 w-2 rounded-full bg-red-600" />
        Non-Veg
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
      <span className="h-2 w-2 rounded-full bg-emerald-600" />
      <span className="h-2 w-2 rounded-full bg-red-600" />
      Veg &amp; Non-Veg
    </span>
  );
}