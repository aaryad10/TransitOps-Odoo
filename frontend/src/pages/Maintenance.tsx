import { useEffect, useState, type FormEvent } from "react";
import api, { getErrorMessage } from "../api";
import type { MaintenanceLog, Vehicle } from "../types";

export default function Maintenance() {
  const [logs, setLogs] = useState<MaintenanceLog[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [form, setForm] = useState({ vehicle_id: "", description: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [closeCosts, setCloseCosts] = useState<Record<number, string>>({});
  const [closingId, setClosingId] = useState<number | null>(null);

  function load() {
    setLoading(true);
    Promise.all([
      api.get<{ data: MaintenanceLog[] }>("/maintenance"),
      api.get<{ data: Vehicle[] }>("/vehicles"),
    ])
      .then(([logsRes, vRes]) => {
        setLogs(logsRes.data.data);
        setVehicles(vRes.data.data);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  function vehicleLabel(id: number) {
    const v = vehicles.find((v) => v.id === id);
    return v ? v.registration_number : `#${id}`;
  }

  // Only a vehicle that is Available can start a new maintenance log — this
  // matches the backend guard and stops an On Trip vehicle from being pulled
  // into the shop mid-trip.
  const eligibleVehicles = vehicles.filter((v) => v.status === "Available");

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post("/maintenance", { vehicle_id: Number(form.vehicle_id), description: form.description });
      setForm({ vehicle_id: "", description: "" });
      load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClose(logId: number) {
    setError(null);
    setClosingId(logId);
    try {
      const rawCost = closeCosts[logId];
      const cost = rawCost !== undefined && rawCost !== "" ? Number(rawCost) : 0;
      await api.post(`/maintenance/${logId}/close`, { cost });
      setCloseCosts((prev) => {
        const next = { ...prev };
        delete next[logId];
        return next;
      });
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setClosingId(null);
    }
  }

  return (
    <div>
      <h1>Maintenance</h1>

      <form onSubmit={handleCreate} style={{ display: "flex", gap: "0.75rem", marginBottom: "1.5rem", alignItems: "flex-start" }}>
        <select value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })} required>
          <option value="">Select vehicle</option>
          {eligibleVehicles.map((v) => (
            <option key={v.id} value={v.id}>{v.registration_number}</option>
          ))}
        </select>
        <input placeholder="Description (e.g. Oil Change)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
        <button type="submit" disabled={submitting}>{submitting ? "Creating…" : "Create Maintenance Log"}</button>
      </form>
      {formError && <div style={{ color: "#b91c1c", marginBottom: "1rem", fontSize: "0.85rem" }}>{formError}</div>}
      {error && <div style={{ color: "#b91c1c", marginBottom: "1rem" }}>{error}</div>}
      {loading && <div style={{ color: "#6b7280", marginBottom: "1rem" }}>Loading…</div>}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb" }}>
            <th>Vehicle</th>
            <th>Description</th>
            <th>Status</th>
            <th>Cost</th>
            <th>Created</th>
            <th>Closed</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
              <td>{vehicleLabel(l.vehicle_id)}</td>
              <td>{l.description}</td>
              <td>
                <span style={{ padding: "0.1rem 0.5rem", borderRadius: 4, fontSize: "0.75rem", background: l.status === "Active" ? "#fef3c7" : "#dcfce7", color: l.status === "Active" ? "#92400e" : "#166534" }}>
                  {l.status}
                </span>
              </td>
              <td>{l.status === "Closed" ? `₹${l.cost}` : "—"}</td>
              <td>{new Date(l.created_at).toLocaleDateString()}</td>
              <td>{l.closed_at ? new Date(l.closed_at).toLocaleDateString() : "—"}</td>
              <td>
                {l.status === "Active" && (
                  <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                    <input
                      type="number"
                      min={0}
                      placeholder="Cost"
                      value={closeCosts[l.id] ?? ""}
                      onChange={(e) => setCloseCosts((prev) => ({ ...prev, [l.id]: e.target.value }))}
                      style={{ width: "5.5rem" }}
                    />
                    <button onClick={() => handleClose(l.id)} disabled={closingId === l.id}>
                      {closingId === l.id ? "Closing…" : "Close"}
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
          {!loading && logs.length === 0 && (
            <tr>
              <td colSpan={7} style={{ padding: "1rem", color: "#9ca3af" }}>
                No maintenance logs yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
