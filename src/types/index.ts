export type UserRole = "ADMIN" | "TOURIST" | "AGENCY";

export interface AgencySummary {
  id: number;
  name: string;
  slug: string;
  rating?: string;
  contact_email: string;
  phone: string;
  years_operating?: number;
  destination_name?: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  agency: AgencySummary | null;
}

export interface Destination {
  id: number;
  name: string;
  slug: string;
  state: string;
  tagline: string;
  description: string;
  best_season: string;
  image_key: string;
  image_url: string;
  is_active: boolean;
  agency_count: number;
  min_price: string | null;
}

export interface ItineraryDay {
  day: number;
  title: string;
  places_visited: string[];
  inn_name: string;
  meals: string;
}

export type FoodOption = "VEG" | "NON_VEG" | "BOTH";
export type FoodChoice = "VEG" | "NON_VEG";
export type BookingStatus = "CONFIRMED" | "CANCELLED" | "COMPLETED";

export interface TourPackage {
  id: number;
  title: string;
  days: number;
  nights: number;
  base_price_per_person: string;
  food_options: FoodOption;
  non_veg_surcharge_per_person: string;
  available_months: string[];
  inns_summary: string;
  highlights: string[];
  agency: AgencySummary;
  destination_name: string;
  destination_slug: string;
  is_active: boolean;
  itinerary_days?: ItineraryDay[];
  destination?: Destination;
}

export interface Booking {
  id: number;
  booking_ref: string;
  package_id?: number;
  package_title_snapshot: string;
  destination_name_snapshot?: string;
  destination_slug?: string;
  agency_name_snapshot?: string;
  agency_email?: string;
  agency_phone?: string;
  tourist_name?: string;
  tourist_email?: string;
  tourist_phone?: string;
  destination_name?: string;
  agency_name?: string;
  days_snapshot: number;
  nights_snapshot: number;
  start_date: string;
  travel_month: string;
  num_travelers: number;
  selected_food: FoodChoice;
  base_price_snapshot: string;
  food_surcharge_snapshot: string;
  subtotal_amount: string;
  tax_amount: string;
  total_amount: string;
  special_requests: string;
  inns_summary?: string;
  itinerary_days?: ItineraryDay[];
  status: BookingStatus;
  created_at: string;
}

export interface DemoAgencyItem {
  id: number;
  name: string;
  email: string;
  destination_name: string;
  destination_slug: string;
}