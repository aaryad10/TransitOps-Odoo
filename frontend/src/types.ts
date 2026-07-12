export type Role = "fleet_manager" | "driver" | "safety_officer" | "financial_analyst";

export interface User {
  id: number;
  name: string;
  role: Role;
}

export type VehicleStatus = "Available" | "On Trip" | "In Shop" | "Retired";

export interface Vehicle {
  id: number;
  registration_number: string;
  name_model: string;
  type: string;
  max_load_capacity: number;
  odometer: number;
  acquisition_cost: number;
  status: VehicleStatus;
  region: string;
}

export type DriverStatus = "Available" | "On Trip" | "Off Duty" | "Suspended";

export interface Driver {
  id: number;
  name: string;
  license_number: string;
  license_category: string;
  license_expiry_date: string;
  contact_number: string;
  safety_score: number;
  status: DriverStatus;
  license_valid?: boolean;
}

export type TripStatus = "Draft" | "Dispatched" | "Completed" | "Cancelled";

export interface Trip {
  id: number;
  source: string;
  destination: string;
  vehicle_id: number;
  driver_id: number;
  cargo_weight: number;
  planned_distance: number;
  final_odometer: number | null;
  fuel_consumed: number | null;
  status: TripStatus;
  created_at: string;
}

export type MaintenanceStatus = "Active" | "Closed";

export interface MaintenanceLog {
  id: number;
  vehicle_id: number;
  description: string;
  status: MaintenanceStatus;
  cost: number;
  created_at: string;
  closed_at: string | null;
}

export interface FuelLog {
  id: number;
  vehicle_id: number;
  liters: number;
  cost: number;
  date: string;
}

export interface Expense {
  id: number;
  vehicle_id: number;
  type: string;
  amount: number;
  date: string;
}

export interface DashboardKPIs {
  active_vehicles: number;
  available_vehicles: number;
  in_maintenance: number;
  active_trips: number;
  pending_trips: number;
  drivers_on_duty: number;
  fleet_utilization_pct: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
