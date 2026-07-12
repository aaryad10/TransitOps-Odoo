// In-memory mock backend. Mirrors the frozen API contract + business rules
// from the build plan exactly, so the frontend can be fully exercised without
// a running server. Only used as a FALLBACK when the real backend at
// VITE_API_URL is unreachable — see api.ts.

import type {
  User,
  Vehicle,
  Driver,
  Trip,
  MaintenanceLog,
  FuelLog,
  Expense,
} from "../types";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysFromNow(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

// ---------- Users (mock auth) ----------
interface MockUser extends User {
  email: string;
  password: string;
}

export const DEMO_CREDENTIALS = { email: "login@gmail.com", password: "login12345" };

const users: MockUser[] = [
  { id: 1, name: "Demo Fleet Manager", role: "fleet_manager", email: "login@gmail.com", password: "login12345" },
  { id: 2, name: "Alex Driver", role: "driver", email: "driver@transitops.com", password: "login12345" },
  { id: 3, name: "Sana Safety", role: "safety_officer", email: "safety@transitops.com", password: "login12345" },
  { id: 4, name: "Fin Analyst", role: "financial_analyst", email: "finance@transitops.com", password: "login12345" },
];

// ---------- Seed data ----------
let vehicles: Vehicle[] = [
  { id: 1, registration_number: "REG-1001", name_model: "Tata Ace", type: "Mini Truck", max_load_capacity: 750, odometer: 12500, acquisition_cost: 650000, status: "Available", region: "North" },
  { id: 2, registration_number: "REG-1002", name_model: "Ashok Leyland Dost", type: "Truck", max_load_capacity: 1500, odometer: 34000, acquisition_cost: 1200000, status: "On Trip", region: "South" },
  { id: 3, registration_number: "REG-1003", name_model: "Mahindra Bolero Pickup", type: "Pickup", max_load_capacity: 1000, odometer: 8000, acquisition_cost: 900000, status: "In Shop", region: "West" },
  { id: 4, registration_number: "REG-1004", name_model: "Eicher Pro 3015", type: "Truck", max_load_capacity: 3000, odometer: 52000, acquisition_cost: 1800000, status: "Retired", region: "East" },
];

let drivers: Driver[] = [
  { id: 1, name: "Alex Menon", license_number: "DL-99881", license_category: "LMV", license_expiry_date: daysFromNow(300), contact_number: "9800000001", safety_score: 92, status: "Available" },
  { id: 2, name: "Priya Nair", license_number: "DL-77123", license_category: "HMV", license_expiry_date: daysFromNow(200), contact_number: "9800000002", safety_score: 88, status: "On Trip" },
  { id: 3, name: "Rakesh Iyer", license_number: "DL-55210", license_category: "LMV", license_expiry_date: daysFromNow(-15), contact_number: "9800000003", safety_score: 70, status: "Available" },
  { id: 4, name: "Vikram Singh", license_number: "DL-44012", license_category: "HMV", license_expiry_date: daysFromNow(120), contact_number: "9800000004", safety_score: 55, status: "Suspended" },
];

let trips: Trip[] = [
  { id: 1, source: "Pune", destination: "Mumbai", vehicle_id: 2, driver_id: 2, cargo_weight: 1200, planned_distance: 150, final_odometer: null, fuel_consumed: null, status: "Dispatched", created_at: new Date().toISOString() },
];

let maintenanceLogs: MaintenanceLog[] = [
  { id: 1, vehicle_id: 3, description: "Brake pad replacement", status: "Active", cost: 0, created_at: new Date().toISOString(), closed_at: null },
];

let fuelLogs: FuelLog[] = [
  { id: 1, vehicle_id: 1, liters: 40, cost: 4200, date: daysFromNow(-10) },
  { id: 2, vehicle_id: 2, liters: 65, cost: 6800, date: daysFromNow(-5) },
];

let expenses: Expense[] = [
  { id: 1, vehicle_id: 1, type: "toll", amount: 350, date: daysFromNow(-8) },
  { id: 2, vehicle_id: 3, type: "maintenance", amount: 5200, date: daysFromNow(-3) },
];

let nextIds = { vehicle: 5, driver: 5, trip: 2, maintenance: 2, fuel: 3, expense: 3 };

// Revenue placeholder rate for ROI calc (₹ per km), as allowed by the plan
// when no explicit revenue field exists yet.
const REVENUE_RATE_PER_KM = 15;

// ---------- Helpers ----------
export class MockApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function ok<T>(data: T) {
  return { success: true as const, data };
}

function withLicenseValid(d: Driver): Driver {
  return { ...d, license_valid: d.license_expiry_date >= today() };
}

function findVehicle(id: number): Vehicle {
  const v = vehicles.find((v) => v.id === id);
  if (!v) throw new MockApiError(404, "Vehicle not found");
  return v;
}

function findDriver(id: number): Driver {
  const d = drivers.find((d) => d.id === id);
  if (!d) throw new MockApiError(404, "Driver not found");
  return d;
}

function findTrip(id: number): Trip {
  const t = trips.find((t) => t.id === id);
  if (!t) throw new MockApiError(404, "Trip not found");
  return t;
}

// ---------- Auth ----------
export function login(email: string, password: string) {
  const u = users.find((u) => u.email === email && u.password === password);
  if (!u) throw new MockApiError(401, "Invalid email or password");
  const { password: _pw, email: _email, ...user } = u;
  return ok({ token: `mock-jwt-${u.id}-${Date.now()}`, user });
}

// ---------- Vehicles ----------
export function getVehicles(params: { type?: string; status?: string; region?: string }) {
  let result = vehicles;
  if (params.type) result = result.filter((v) => v.type === params.type);
  if (params.status) result = result.filter((v) => v.status === params.status);
  if (params.region) result = result.filter((v) => v.region === params.region);
  return ok(result);
}

export function createVehicle(body: Partial<Vehicle>) {
  if (!body.registration_number) throw new MockApiError(400, "Registration number is required");
  if (vehicles.some((v) => v.registration_number === body.registration_number)) {
    throw new MockApiError(409, "Registration number already exists");
  }
  const v: Vehicle = {
    id: nextIds.vehicle++,
    registration_number: body.registration_number,
    name_model: body.name_model || "",
    type: body.type || "",
    max_load_capacity: Number(body.max_load_capacity) || 0,
    odometer: Number(body.odometer) || 0,
    acquisition_cost: Number(body.acquisition_cost) || 0,
    status: "Available",
    region: body.region || "",
  };
  vehicles = [...vehicles, v];
  return ok(v);
}

export function patchVehicle(id: number, body: Partial<Vehicle>) {
  const v = findVehicle(id);
  if (body.registration_number && body.registration_number !== v.registration_number) {
    if (vehicles.some((o) => o.id !== id && o.registration_number === body.registration_number)) {
      throw new MockApiError(409, "Registration number already exists");
    }
  }
  const updated = { ...v, ...body, id: v.id };
  vehicles = vehicles.map((o) => (o.id === id ? updated : o));
  return ok(updated);
}

export function retireVehicle(id: number) {
  const v = findVehicle(id);
  if (v.status === "Retired") throw new MockApiError(400, "Vehicle is already Retired");
  if (v.status === "On Trip") throw new MockApiError(400, "Cannot retire a vehicle that is On Trip");
  const updated: Vehicle = { ...v, status: "Retired" };
  vehicles = vehicles.map((o) => (o.id === id ? updated : o));
  return ok(updated);
}

export function reactivateVehicle(id: number) {
  const v = findVehicle(id);
  if (v.status !== "Retired") throw new MockApiError(400, "Only Retired vehicles can be reactivated");
  const updated: Vehicle = { ...v, status: "Available" };
  vehicles = vehicles.map((o) => (o.id === id ? updated : o));
  return ok(updated);
}

// ---------- Drivers ----------
export function getDrivers(params: { status?: string }) {
  let result = drivers;
  if (params.status) result = result.filter((d) => d.status === params.status);
  return ok(result.map(withLicenseValid));
}

export function createDriver(body: Partial<Driver>) {
  if (!body.name || !body.license_number) throw new MockApiError(400, "Name and license number are required");
  const d: Driver = {
    id: nextIds.driver++,
    name: body.name,
    license_number: body.license_number,
    license_category: body.license_category || "",
    license_expiry_date: body.license_expiry_date || today(),
    contact_number: body.contact_number || "",
    safety_score: Number(body.safety_score) || 0,
    status: "Available",
  };
  drivers = [...drivers, d];
  return ok(withLicenseValid(d));
}

export function patchDriver(id: number, body: Partial<Driver>) {
  const d = findDriver(id);
  const updated = { ...d, ...body, id: d.id };
  drivers = drivers.map((o) => (o.id === id ? updated : o));
  return ok(withLicenseValid(updated));
}

// ---------- Trips ----------
export function getTrips(params: { status?: string }) {
  let result = trips;
  if (params.status) result = result.filter((t) => t.status === params.status);
  return ok(result);
}

export function createTrip(body: {
  source: string;
  destination: string;
  vehicle_id: number;
  driver_id: number;
  cargo_weight: number;
  planned_distance: number;
}) {
  const vehicle = findVehicle(Number(body.vehicle_id));
  const driver = findDriver(Number(body.driver_id));

  if (Number(body.cargo_weight) > vehicle.max_load_capacity) {
    throw new MockApiError(400, "Cargo weight exceeds vehicle capacity");
  }
  if (vehicle.status !== "Available") {
    throw new MockApiError(400, "Selected vehicle is not available");
  }
  if (driver.status === "Suspended") {
    throw new MockApiError(400, "Driver is suspended");
  }
  if (driver.status !== "Available") {
    throw new MockApiError(400, "Selected driver is not available");
  }
  if (driver.license_expiry_date < today()) {
    throw new MockApiError(400, "Driver license expired");
  }

  const t: Trip = {
    id: nextIds.trip++,
    source: body.source,
    destination: body.destination,
    vehicle_id: vehicle.id,
    driver_id: driver.id,
    cargo_weight: Number(body.cargo_weight),
    planned_distance: Number(body.planned_distance),
    final_odometer: null,
    fuel_consumed: null,
    status: "Draft",
    created_at: new Date().toISOString(),
  };
  trips = [...trips, t];
  return ok(t);
}

export function dispatchTrip(id: number) {
  const t = findTrip(id);
  const vehicle = findVehicle(t.vehicle_id);
  const driver = findDriver(t.driver_id);
  if (vehicle.status !== "Available") throw new MockApiError(400, "Vehicle is no longer available");
  if (driver.status !== "Available") throw new MockApiError(400, "Driver is no longer available");

  const updatedTrip = { ...t, status: "Dispatched" as const };
  trips = trips.map((o) => (o.id === id ? updatedTrip : o));
  vehicles = vehicles.map((v) => (v.id === vehicle.id ? { ...v, status: "On Trip" as const } : v));
  drivers = drivers.map((d) => (d.id === driver.id ? { ...d, status: "On Trip" as const } : d));
  return ok(updatedTrip);
}

export function completeTrip(id: number, finalOdometer: number, fuelConsumed: number) {
  const t = findTrip(id);
  if (t.status !== "Dispatched") throw new MockApiError(400, "Only dispatched trips can be completed");

  const updatedTrip: Trip = { ...t, status: "Completed", final_odometer: Number(finalOdometer), fuel_consumed: Number(fuelConsumed) };
  trips = trips.map((o) => (o.id === id ? updatedTrip : o));
  vehicles = vehicles.map((v) => (v.id === t.vehicle_id ? { ...v, status: "Available" as const, odometer: Number(finalOdometer) } : v));
  drivers = drivers.map((d) => (d.id === t.driver_id ? { ...d, status: "Available" as const } : d));
  return ok(updatedTrip);
}

export function cancelTrip(id: number) {
  const t = findTrip(id);
  if (t.status !== "Dispatched") throw new MockApiError(400, "Only dispatched trips can be cancelled");

  const updatedTrip = { ...t, status: "Cancelled" as const };
  trips = trips.map((o) => (o.id === id ? updatedTrip : o));
  vehicles = vehicles.map((v) => (v.id === t.vehicle_id ? { ...v, status: "Available" as const } : v));
  drivers = drivers.map((d) => (d.id === t.driver_id ? { ...d, status: "Available" as const } : d));
  return ok(updatedTrip);
}

// ---------- Maintenance ----------
export function getMaintenance(params: { vehicle_id?: number; status?: string }) {
  let result = maintenanceLogs;
  if (params.vehicle_id) result = result.filter((m) => m.vehicle_id === Number(params.vehicle_id));
  if (params.status) result = result.filter((m) => m.status === params.status);
  return ok(result);
}

export function createMaintenance(body: { vehicle_id: number; description: string }) {
  const vehicle = findVehicle(Number(body.vehicle_id));
  if (vehicle.status !== "Available") {
    throw new MockApiError(400, `Vehicle must be Available to start maintenance (current status: ${vehicle.status})`);
  }
  const log: MaintenanceLog = {
    id: nextIds.maintenance++,
    vehicle_id: vehicle.id,
    description: body.description,
    status: "Active",
    cost: 0,
    created_at: new Date().toISOString(),
    closed_at: null,
  };
  maintenanceLogs = [...maintenanceLogs, log];
  vehicles = vehicles.map((v) => (v.id === vehicle.id ? { ...v, status: "In Shop" as const } : v));
  return ok(log);
}

export function closeMaintenance(id: number, cost?: number) {
  const log = maintenanceLogs.find((m) => m.id === id);
  if (!log) throw new MockApiError(404, "Maintenance log not found");
  if (log.status !== "Active") throw new MockApiError(400, "Only Active maintenance logs can be closed");
  const finalCost = cost != null && !Number.isNaN(cost) ? cost : log.cost;
  const updated = { ...log, status: "Closed" as const, cost: finalCost, closed_at: new Date().toISOString() };
  maintenanceLogs = maintenanceLogs.map((m) => (m.id === id ? updated : m));
  vehicles = vehicles.map((v) => {
    if (v.id !== log.vehicle_id) return v;
    if (v.status === "Retired") return v;
    return { ...v, status: "Available" as const };
  });
  return ok(updated);
}

// ---------- Fuel logs & Expenses ----------
export function getFuelLogs(params: { vehicle_id?: number }) {
  let result = fuelLogs;
  if (params.vehicle_id) result = result.filter((f) => f.vehicle_id === Number(params.vehicle_id));
  return ok(result);
}

export function createFuelLog(body: { vehicle_id: number; liters: number; cost: number; date: string }) {
  findVehicle(Number(body.vehicle_id));
  const f: FuelLog = {
    id: nextIds.fuel++,
    vehicle_id: Number(body.vehicle_id),
    liters: Number(body.liters),
    cost: Number(body.cost),
    date: body.date,
  };
  fuelLogs = [...fuelLogs, f];
  return ok(f);
}

export function getExpenses(params: { vehicle_id?: number }) {
  let result = expenses;
  if (params.vehicle_id) result = result.filter((e) => e.vehicle_id === Number(params.vehicle_id));
  return ok(result);
}

export function createExpense(body: { vehicle_id: number; type: string; amount: number; date: string }) {
  findVehicle(Number(body.vehicle_id));
  const e: Expense = {
    id: nextIds.expense++,
    vehicle_id: Number(body.vehicle_id),
    type: body.type,
    amount: Number(body.amount),
    date: body.date,
  };
  expenses = [...expenses, e];
  return ok(e);
}

// ---------- Dashboard KPIs ----------
export function getDashboardKpis(params: { type?: string; status?: string; region?: string }) {
  let vs = vehicles;
  if (params.type) vs = vs.filter((v) => v.type === params.type);
  if (params.status) vs = vs.filter((v) => v.status === params.status);
  if (params.region) vs = vs.filter((v) => v.region === params.region);

  const nonRetired = vs.filter((v) => v.status !== "Retired");
  const kpis = {
    active_vehicles: vs.filter((v) => v.status === "On Trip").length,
    available_vehicles: vs.filter((v) => v.status === "Available").length,
    in_maintenance: vs.filter((v) => v.status === "In Shop").length,
    active_trips: trips.filter((t) => t.status === "Dispatched").length,
    pending_trips: trips.filter((t) => t.status === "Draft").length,
    drivers_on_duty: drivers.filter((d) => d.status === "On Trip").length,
    fleet_utilization_pct: nonRetired.length
      ? Math.round((vs.filter((v) => v.status === "On Trip").length / nonRetired.length) * 1000) / 10
      : 0,
  };
  return ok(kpis);
}

// ---------- Reports ----------
export function reportFuelEfficiency(vehicleId?: number) {
  const targetVehicles = vehicleId ? vehicles.filter((v) => v.id === vehicleId) : vehicles;
  const rows = targetVehicles.map((v) => {
    const completed = trips.filter((t) => t.vehicle_id === v.id && t.status === "Completed");
    const distance = completed.reduce((s, t) => s + (t.planned_distance || 0), 0);
    const fuel = completed.reduce((s, t) => s + (t.fuel_consumed || 0), 0);
    return {
      vehicle_id: v.id,
      registration_number: v.registration_number,
      total_distance_km: distance,
      total_fuel_liters: fuel,
      efficiency_km_per_liter: fuel > 0 ? Math.round((distance / fuel) * 100) / 100 : 0,
    };
  });
  return ok(rows);
}

function maintenanceCostFor(vehicleId: number): number {
  return maintenanceLogs
    .filter((m) => m.vehicle_id === vehicleId && m.status === "Closed")
    .reduce((s, m) => s + (m.cost || 0), 0);
}

export function reportOperationalCost(vehicleId?: number) {
  const targetVehicles = vehicleId ? vehicles.filter((v) => v.id === vehicleId) : vehicles;
  const rows = targetVehicles.map((v) => {
    const fuelCost = fuelLogs.filter((f) => f.vehicle_id === v.id).reduce((s, f) => s + f.cost, 0);
    const maintenanceCost = maintenanceCostFor(v.id);
    return {
      vehicle_id: v.id,
      registration_number: v.registration_number,
      fuel_cost: fuelCost,
      maintenance_cost: maintenanceCost,
      total_cost: fuelCost + maintenanceCost,
    };
  });
  return ok(rows);
}

export function reportVehicleRoi(vehicleId?: number) {
  const targetVehicles = vehicleId ? vehicles.filter((v) => v.id === vehicleId) : vehicles;
  const rows = targetVehicles.map((v) => {
    const completed = trips.filter((t) => t.vehicle_id === v.id && t.status === "Completed");
    const distance = completed.reduce((s, t) => s + (t.planned_distance || 0), 0);
    const revenue = distance * REVENUE_RATE_PER_KM;
    const fuelCost = fuelLogs.filter((f) => f.vehicle_id === v.id).reduce((s, f) => s + f.cost, 0);
    const maintenanceCost = maintenanceCostFor(v.id);
    const roi = v.acquisition_cost > 0 ? (revenue - (fuelCost + maintenanceCost)) / v.acquisition_cost : 0;
    return {
      vehicle_id: v.id,
      registration_number: v.registration_number,
      revenue,
      fuel_cost: fuelCost,
      maintenance_cost: maintenanceCost,
      roi_pct: Math.round(roi * 1000) / 10,
    };
  });
  return ok(rows);
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => String(row[h] ?? "")).join(","));
  }
  return lines.join("\n");
}

export function exportReportCsv(reportType: string): string {
  if (reportType === "fuel-efficiency") return toCsv(reportFuelEfficiency().data);
  if (reportType === "operational-cost") return toCsv(reportOperationalCost().data);
  if (reportType === "vehicle-roi") return toCsv(reportVehicleRoi().data);
  throw new MockApiError(400, "Unknown report type");
}
