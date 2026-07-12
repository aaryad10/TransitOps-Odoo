import { useEffect, useState, type FormEvent } from "react";
import api, { getErrorMessage } from "../api";
import type { Trip, Vehicle, Driver } from "../types";

const EMPTY_FORM = { source: "", destination: "", vehicle_id: "", driver_id: "", cargo_weight: "", planned_distance: "" };

export default function Trips() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [allVehicles, setAllVehicles] = useState<Vehicle[]>([]);
  const [allDrivers, setAllDrivers] = useState<Driver[]>([]);
  const [availableVehicles, setAvailableVehicles] = useState<Vehicle[]>([]);
  const [availableDrivers, setAvailableDrivers] = useState<Driver[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState(EMPTY_FORM);
  const [completingTrip, setCompletingTrip] = useState<Trip | null>(null);
  const [completeForm, setCompleteForm] = useState({ final_odometer: "", fuel_consumed: "" });

  function load() {
    setLoading(true);
    Promise.all([
      api.get<{ data: Trip[] }>("/trips"),
      api.get<{ data: Vehicle[] }>("/vehicles"),
      api.get<{ data: Driver[] }>("/drivers"),
      api.get<{ data: Vehicle[] }>("/vehicles", { params: { status: "Available" } }),
      api.get<{ data: Driver[] }>("/drivers", { params: { status: "Available" } }),
    ])
      .then(([tripsRes, vRes, dRes, availVRes, availDRes]) => {
        setTrips(tripsRes.data.data);
        setAllVehicles(vRes.data.data);
        setAllDrivers(dRes.data.data);
        setAvailableVehicles(availVRes.data.data);
        setAvailableDrivers(availDRes.data.data);
      })
      .catch((err) => setActionError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  function vehicleLabel(id: number) {
    const v = allVehicles.find((v) => v.id === id);
    return v ? v.registration_number : `#${id}`;
  }
  function driverLabel(id: number) {
    const d = allDrivers.find((d) => d.id === id);
    return d ? d.name : `#${id}`;
  }

  async function handleCreateTrip(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post("/trips", {
        ...form,
        vehicle_id: Number(form.vehicle_id),
        driver_id: Number(form.driver_id),
        cargo_weight: Number(form.cargo_weight),
        planned_distance: Number(form.planned_distance),
      });
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDispatch(tripId: number) {
    setActionError(null);
    try {
      await api.post(`/trips/${tripId}/dispatch`);
      load();
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  function openComplete(t: Trip) {
    setCompletingTrip(t);
    const v = allVehicles.find((v) => v.id === t.vehicle_id);
    setCompleteForm({ final_odometer: v ? String(v.odometer) : "", fuel_consumed: "" });
  }

  async function submitComplete(e: FormEvent) {
    e.preventDefault();
    if (!completingTrip) return;
    setActionError(null);
    try {
      await api.post(`/trips/${completingTrip.id}/complete`, {
        final_odometer: Number(completeForm.final_odometer),
        fuel_consumed: Number(completeForm.fuel_consumed),
      });
      setCompletingTrip(null);
      load();
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  async function handleCancel(tripId: number) {
    setActionError(null);
    try {
      await api.post(`/trips/${tripId}/cancel`);
      load();
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  const statusColor: Record<Trip["status"], { bg: string; fg: string }> = {
    Draft: { bg: "#f3f4f6", fg: "#6b7280" },
    Dispatched: { bg: "#dbeafe", fg: "#1e40af" },
    Completed: { bg: "#dcfce7", fg: "#166534" },
    Cancelled: { bg: "#fee2e2", fg: "#b91c1c" },
  };

  return (
    <div>
      <h1>Trips</h1>

      <form onSubmit={handleCreateTrip} style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem", maxWidth: 760, marginBottom: "1.5rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
        <input placeholder="Source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} required />
        <input placeholder="Destination" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} required />
        <select value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })} required>
          <option value="">Select vehicle</option>
          {availableVehicles.map((v) => (
            <option key={v.id} value={v.id}>{v.registration_number} (max {v.max_load_capacity}kg)</option>
          ))}
        </select>
        <select value={form.driver_id} onChange={(e) => setForm({ ...form, driver_id: e.target.value })} required>
          <option value="">Select driver</option>
          {availableDrivers.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <input type="number" placeholder="Cargo weight (kg)" value={form.cargo_weight} onChange={(e) => setForm({ ...form, cargo_weight: e.target.value })} required />
        <input type="number" placeholder="Planned distance (km)" value={form.planned_distance} onChange={(e) => setForm({ ...form, planned_distance: e.target.value })} required />
        <button type="submit" disabled={submitting} style={{ gridColumn: "span 3" }}>
          {submitting ? "Creating…" : "Create Trip"}
        </button>
        {formError && <div style={{ gridColumn: "span 3", color: "#b91c1c", fontSize: "0.85rem" }}>{formError}</div>}
      </form>

      {actionError && <div style={{ color: "#b91c1c", marginBottom: "1rem" }}>{actionError}</div>}
      {loading && <div style={{ color: "#6b7280", marginBottom: "1rem" }}>Loading…</div>}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb" }}>
            <th>Route</th>
            <th>Vehicle</th>
            <th>Driver</th>
            <th>Cargo (kg)</th>
            <th>Distance (km)</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {trips.map((t) => (
            <tr key={t.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
              <td>{t.source} → {t.destination}</td>
              <td>{vehicleLabel(t.vehicle_id)}</td>
              <td>{driverLabel(t.driver_id)}</td>
              <td>{t.cargo_weight}</td>
              <td>{t.planned_distance}</td>
              <td>
                <span style={{ padding: "0.1rem 0.5rem", borderRadius: 4, fontSize: "0.75rem", background: statusColor[t.status].bg, color: statusColor[t.status].fg }}>
                  {t.status}
                </span>
              </td>
              <td>
                {t.status === "Draft" && <button onClick={() => handleDispatch(t.id)}>Dispatch</button>}
                {t.status === "Dispatched" && (
                  <>
                    <button onClick={() => openComplete(t)}>Complete</button>{" "}
                    <button onClick={() => handleCancel(t.id)}>Cancel</button>
                  </>
                )}
                {(t.status === "Completed" || t.status === "Cancelled") && (
                  <span style={{ color: "#9ca3af", fontSize: "0.8rem" }}>—</span>
                )}
              </td>
            </tr>
          ))}
          {!loading && trips.length === 0 && (
            <tr>
              <td colSpan={7} style={{ padding: "1rem", color: "#9ca3af" }}>
                No trips yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {completingTrip && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <form onSubmit={submitComplete} style={{ background: "#fff", borderRadius: 8, padding: "1.5rem", width: 320, display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <h3 style={{ margin: 0 }}>Complete Trip #{completingTrip.id}</h3>
            <label style={{ fontSize: "0.8rem", color: "#6b7280" }}>
              Final Odometer
              <input type="number" value={completeForm.final_odometer} onChange={(e) => setCompleteForm({ ...completeForm, final_odometer: e.target.value })} required style={{ width: "100%", marginTop: "0.25rem" }} />
            </label>
            <label style={{ fontSize: "0.8rem", color: "#6b7280" }}>
              Fuel Consumed (liters)
              <input type="number" value={completeForm.fuel_consumed} onChange={(e) => setCompleteForm({ ...completeForm, fuel_consumed: e.target.value })} required style={{ width: "100%", marginTop: "0.25rem" }} />
            </label>
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setCompletingTrip(null)}>Cancel</button>
              <button type="submit">Complete Trip</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
