export type UserRole = "ADMIN" | "TOURIST" | "AGENCY";

export interface AgencySummary {
  id: number;
  name: string;
  slug: string;
  rating?: string | null;
  contact_email: string;
  phone: string;
  years_operating?: number | null;
  destination_name?: string | null;
  is_active?: boolean;
  packages_count?: number;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  is_active?: boolean;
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
  package_count?: number;
  min_price: string | null;
  created_at?: string;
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
export type DestinationSortOption =
  | "newest"
  | "oldest"
  | "price_asc"
  | "price_desc"
  | "name_asc";
export type BudgetTier = "" | "affordable" | "mid" | "premium";
export type BookingStatus = "CONFIRMED" | "ONGOING" | "COMPLETED" | "CANCELLED";
export type TripPhase = "WILL_BEGIN" | "ONGOING" | "COMPLETED" | "CANCELLED";

export interface AgencyDestinationOption {
  id: number;
  name: string;
  slug: string;
  state: string;
  best_season: string;
  image_key: string;
  image_url: string;
}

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
  destination_id?: number | null;
  destination_name: string;
  destination_slug: string;
  destination_state?: string;
  destination_image_key?: string;
  image_url?: string;
  effective_image_url?: string;
  is_active: boolean;
  itinerary_days?: ItineraryDay[];
  destination?: Destination;
  bookings_count?: number;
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
  trip_phase?: TripPhase;
  end_date?: string;
  checkin_opens_on?: string;
  days_until_departure?: number;
  current_trip_day?: number | null;
  is_departure_due?: boolean;
  can_start_trip?: boolean;
  can_complete_trip?: boolean;
  is_early_completion?: boolean;
  can_cancel?: boolean;
  trip_started_at?: string | null;
  trip_completed_at?: string | null;
  trip_status_note?: string;
  status_updated_at?: string | null;
  created_at: string;
}

export interface AdminUserAgencyInfo {
  id: number;
  name: string;
  destination_name: string;
  is_active: boolean;
  rating: string;
  packages_count: number;
  active_bookings: number;
  total_travelers: number;
}

export interface AdminUserRecord {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  is_active: boolean;
  is_online: boolean;
  last_login: string | null;
  last_seen_at: string | null;
  revoked_at: string | null;
  date_joined: string | null;
  bookings_count: number;
  agency: AdminUserAgencyInfo | null;
}

export interface AdminUsersSummary {
  total_users: number;
  online_now: number;
  online_agencies: number;
  online_tourists: number;
  online_admins: number;
  active_accounts: number;
  revoked_accounts: number;
  total_agencies: number;
  active_agencies: number;
  total_tourists: number;
  total_admins: number;
}

export interface AdminUsersResponse {
  summary: AdminUsersSummary;
  users: AdminUserRecord[];
}

export type RevokeMode = "FORCE_LOGOUT" | "SUSPEND" | "RESTORE";

export interface AdminCatalogSummaryResponse {
  destinations: Destination[];
  agencies: AgencySummary[];
  packages: TourPackage[];
}

export interface CatalogPublishResponse {
  detail: string;
  destination: Destination;
  agency: AgencySummary;
  package: TourPackage;
  generated_credentials: {
    email: string;
    temporary_password: string;
  } | null;
}