import type { FoodChoice } from "@/types";

export interface LocalPriceBreakdown {
  basePerPerson: number;
  foodSurchargePerPerson: number;
  subtotal: number;
  gst: number;
  total: number;
}

export function computeLinearPrice(
  basePriceStr: string,
  numTravelers: number,
  selectedFood: FoodChoice,
  nonVegSurchargeStr: string
): LocalPriceBreakdown {
  const basePerPerson = parseFloat(basePriceStr) || 0;
  const foodSurchargePerPerson =
    selectedFood === "NON_VEG" ? parseFloat(nonVegSurchargeStr) || 0 : 0;

  const subtotal = Math.round((basePerPerson + foodSurchargePerPerson) * numTravelers * 100) / 100;
  const gst = Math.round(subtotal * 0.05 * 100) / 100;
  const total = Math.round((subtotal + gst) * 100) / 100;

  return {
    basePerPerson,
    foodSurchargePerPerson,
    subtotal,
    gst,
    total,
  };
}