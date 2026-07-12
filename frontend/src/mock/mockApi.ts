import * as db from "./mockDb";
import { MockApiError } from "./mockDb";

export interface MockAxiosError {
  isMockError: true;
  response: { status: number; data: { success: false; error: string } };
  message: string;
}

function mockError(status: number, message: string): MockAxiosError {
  return {
    isMockError: true,
    response: { status, data: { success: false, error: message } },
    message,
  };
}

// ---------- Backend reachability status (for the UI banner) ----------
export type BackendStatus = "unknown" | "live" | "mock";
let status: BackendStatus = "unknown";
const listeners = new Set<(s: BackendStatus) => void>();

export function setBackendStatus(next: BackendStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((l) => l(status));
}

export function getBackendStatus() {
  return status;
}

export function subscribeBackendStatus(listener: (s: BackendStatus) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Simulate realistic network latency so loading states are visible
function delay<T>(value: T, ms = 250): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

const idFromPath = (path: string, prefix: string): number | null => {
  const m = path.match(new RegExp(`^${prefix}/(\\d+)`));
  return m ? Number(m[1]) : null;
};

/**
 * Routes a request to the in-memory mock DB. Path is relative (no /api
 * prefix, matching how pages call api.get("/vehicles") etc).
 * Throws a MockAxiosError-shaped rejection on business-rule failures so
 * getErrorMessage() in api.ts can read it the same way as a real axios error.
 */
export async function mockRequest<T = unknown>(
  method: string,
  path: string,
  params: Record<string, unknown> = {},
  data: Record<string, unknown> = {}
): Promise<{ data: T }> {
  const m = method.toLowerCase();

  try {
    // CSV export returns raw text, not the {success,data} envelope
    if (path.startsWith("/reports/export.csv")) {
      const csv = db.exportReportCsv(String(params.report_type || ""));
      return delay({ data: csv as unknown as T });
    }

    if (path === "/auth/login" && m === "post") {
      return delay({ data: db.login(String(data.email), String(data.password)) as unknown as T });
    }

    if (path === "/vehicles" && m === "get") {
      return delay({ data: db.getVehicles(params as any) as unknown as T });
    }
    if (path === "/vehicles" && m === "post") {
      return delay({ data: db.createVehicle(data) as unknown as T });
    }
    {
      const id = idFromPath(path, "/vehicles");
      if (id !== null && m === "patch") {
        return delay({ data: db.patchVehicle(id, data) as unknown as T });
      }
    }
    if (/^\/vehicles\/\d+\/retire$/.test(path) && m === "post") {
      const id = idFromPath(path, "/vehicles")!;
      return delay({ data: db.retireVehicle(id) as unknown as T });
    }
    if (/^\/vehicles\/\d+\/reactivate$/.test(path) && m === "post") {
      const id = idFromPath(path, "/vehicles")!;
      return delay({ data: db.reactivateVehicle(id) as unknown as T });
    }

    if (path === "/drivers" && m === "get") {
      return delay({ data: db.getDrivers(params as any) as unknown as T });
    }
    if (path === "/drivers" && m === "post") {
      return delay({ data: db.createDriver(data) as unknown as T });
    }
    {
      const id = idFromPath(path, "/drivers");
      if (id !== null && m === "patch") {
        return delay({ data: db.patchDriver(id, data) as unknown as T });
      }
    }

    if (path === "/trips" && m === "get") {
      return delay({ data: db.getTrips(params as any) as unknown as T });
    }
    if (path === "/trips" && m === "post") {
      return delay({ data: db.createTrip(data as any) as unknown as T });
    }
    if (/^\/trips\/\d+\/dispatch$/.test(path) && m === "post") {
      const id = idFromPath(path, "/trips")!;
      return delay({ data: db.dispatchTrip(id) as unknown as T });
    }
    if (/^\/trips\/\d+\/complete$/.test(path) && m === "post") {
      const id = idFromPath(path, "/trips")!;
      return delay({ data: db.completeTrip(id, Number(data.final_odometer), Number(data.fuel_consumed)) as unknown as T });
    }
    if (/^\/trips\/\d+\/cancel$/.test(path) && m === "post") {
      const id = idFromPath(path, "/trips")!;
      return delay({ data: db.cancelTrip(id) as unknown as T });
    }

    if (path === "/maintenance" && m === "get") {
      return delay({ data: db.getMaintenance(params as any) as unknown as T });
    }
    if (path === "/maintenance" && m === "post") {
      return delay({ data: db.createMaintenance(data as any) as unknown as T });
    }
    if (/^\/maintenance\/\d+\/close$/.test(path) && m === "post") {
      const id = idFromPath(path, "/maintenance")!;
      const cost = data.cost != null ? Number(data.cost) : undefined;
      return delay({ data: db.closeMaintenance(id, cost) as unknown as T });
    }

    if (path === "/fuel-logs" && m === "get") {
      return delay({ data: db.getFuelLogs(params as any) as unknown as T });
    }
    if (path === "/fuel-logs" && m === "post") {
      return delay({ data: db.createFuelLog(data as any) as unknown as T });
    }

    if (path === "/expenses" && m === "get") {
      return delay({ data: db.getExpenses(params as any) as unknown as T });
    }
    if (path === "/expenses" && m === "post") {
      return delay({ data: db.createExpense(data as any) as unknown as T });
    }

    if (path === "/dashboard/kpis" && m === "get") {
      return delay({ data: db.getDashboardKpis(params as any) as unknown as T });
    }

    if (path === "/reports/fuel-efficiency" && m === "get") {
      return delay({ data: db.reportFuelEfficiency(params.vehicle_id ? Number(params.vehicle_id) : undefined) as unknown as T });
    }
    if (path === "/reports/operational-cost" && m === "get") {
      return delay({ data: db.reportOperationalCost(params.vehicle_id ? Number(params.vehicle_id) : undefined) as unknown as T });
    }
    if (path === "/reports/vehicle-roi" && m === "get") {
      return delay({ data: db.reportVehicleRoi(params.vehicle_id ? Number(params.vehicle_id) : undefined) as unknown as T });
    }

    throw mockError(404, `Mock endpoint not implemented: ${m.toUpperCase()} ${path}`);
  } catch (err) {
    if (err instanceof MockApiError) {
      throw mockError(err.status, err.message);
    }
    if ((err as MockAxiosError).isMockError) throw err;
    throw mockError(500, "Unexpected mock backend error");
  }
}
