import { useEffect, useState, type FormEvent } from "react";
import api, { getErrorMessage } from "../api";
import type { Vehicle } from "../types";
import { useAuth } from "../context/AuthContext";

const EMPTY_FORM = {
  registration_number: "",
  name_model: "",
  type: "",
  max_load_capacity: "",
  odometer: "",
  acquisition_cost: "",
  region: "",
};

export default function Vehicles() {
  const { user } = useAuth();
  const canManage = user?.role === "fleet_manager";

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [filters, setFilters] = useState({ type: "", status: "", region: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Partial<Vehicle>>({});

  function load() {
    setLoading(true);
    setError(null);
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    api
      .get<{ data: Vehicle[] }>("/vehicles", { params })
      .then((res) => setVehicles(res.data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }

  useEffect(load, [filters]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post("/vehicles", {
        ...form,
        max_load_capacity: Number(form.max_load_capacity),
        odometer: Number(form.odometer) || 0,
        acquisition_cost: Number(form.acquisition_cost) || 0,
      });
      setForm(EMPTY_FORM);
      setShowForm(false);
      load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(v: Vehicle) {
    setEditingId(v.id);
    setEditForm({ name_model: v.name_model, type: v.type, max_load_capacity: v.max_load_capacity, region: v.region, acquisition_cost: v.acquisition_cost });
  }

  async function saveEdit(id: number) {
    try {
      await api.patch(`/vehicles/${id}`, editForm);
      setEditingId(null);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function handleRetire(id: number) {
    setError(null);
    try {
      await api.post(`/vehicles/${id}/retire`);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function handleReactivate(id: number) {
    setError(null);
    try {
      await api.post(`/vehicles/${id}/reactivate`);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  const distinctTypes = Array.from(new Set(vehicles.map((v) => v.type))).filter(Boolean);
  const distinctRegions = Array.from(new Set(vehicles.map((v) => v.region))).filter(Boolean);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Vehicles</h1>
        {canManage && (
          <button onClick={() => setShowForm((s) => !s)}>{showForm ? "Cancel" : "Register Vehicle"}</button>
        )}
      </div>

      <div style={{ display: "flex", gap: "0.75rem", margin: "1rem 0" }}>
        <select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
          <option value="">All types</option>
          {distinctTypes.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All statuses</option>
          {["Available", "On Trip", "In Shop", "Retired"].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filters.region} onChange={(e) => setFilters({ ...filters, region: e.target.value })}>
          <option value="">All regions</option>
          {distinctRegions.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      {canManage && showForm && (
        <form onSubmit={handleCreate} style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem", maxWidth: 720, marginBottom: "1.5rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
          <input placeholder="Registration Number" value={form.registration_number} onChange={(e) => setForm({ ...form, registration_number: e.target.value })} required />
          <input placeholder="Name / Model" value={form.name_model} onChange={(e) => setForm({ ...form, name_model: e.target.value })} required />
          <input placeholder="Type (e.g. Truck)" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} required />
          <input type="number" placeholder="Max Load Capacity (kg)" value={form.max_load_capacity} onChange={(e) => setForm({ ...form, max_load_capacity: e.target.value })} required />
          <input type="number" placeholder="Odometer" value={form.odometer} onChange={(e) => setForm({ ...form, odometer: e.target.value })} />
          <input type="number" placeholder="Acquisition Cost" value={form.acquisition_cost} onChange={(e) => setForm({ ...form, acquisition_cost: e.target.value })} />
          <input placeholder="Region" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} />
          <button type="submit" disabled={submitting} style={{ gridColumn: "span 3" }}>
            {submitting ? "Registering…" : "Register Vehicle"}
          </button>
          {formError && <div style={{ gridColumn: "span 3", color: "#b91c1c", fontSize: "0.85rem" }}>{formError}</div>}
        </form>
      )}

      {error && <div style={{ color: "#b91c1c", marginBottom: "1rem" }}>{error}</div>}
      {loading && <div style={{ color: "#6b7280", marginBottom: "1rem" }}>Loading…</div>}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb" }}>
            <th>Registration No.</th>
            <th>Name/Model</th>
            <th>Type</th>
            <th>Max Load</th>
            <th>Status</th>
            <th>Odometer</th>
            <th>Region</th>
            {canManage && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {vehicles.map((v) => (
            <tr key={v.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
              <td>{v.registration_number}</td>
              <td>{editingId === v.id ? <input value={editForm.name_model ?? ""} onChange={(e) => setEditForm({ ...editForm, name_model: e.target.value })} /> : v.name_model}</td>
              <td>{editingId === v.id ? <input value={editForm.type ?? ""} onChange={(e) => setEditForm({ ...editForm, type: e.target.value })} /> : v.type}</td>
              <td>{editingId === v.id ? <input type="number" value={editForm.max_load_capacity ?? 0} onChange={(e) => setEditForm({ ...editForm, max_load_capacity: Number(e.target.value) })} /> : `${v.max_load_capacity} kg`}</td>
              <td>
                <span style={{
                  padding: "0.1rem 0.5rem", borderRadius: 4, fontSize: "0.75rem",
                  background: v.status === "Available" ? "#dcfce7" : v.status === "On Trip" ? "#dbeafe" : v.status === "In Shop" ? "#fef3c7" : "#f3f4f6",
                  color: v.status === "Available" ? "#166534" : v.status === "On Trip" ? "#1e40af" : v.status === "In Shop" ? "#92400e" : "#6b7280",
                }}>
                  {v.status}
                </span>
              </td>
              <td>{v.odometer}</td>
              <td>{editingId === v.id ? <input value={editForm.region ?? ""} onChange={(e) => setEditForm({ ...editForm, region: e.target.value })} /> : v.region}</td>
              {canManage && (
                <td>
                  {editingId === v.id ? (
                    <>
                      <button onClick={() => saveEdit(v.id)}>Save</button>{" "}
                      <button onClick={() => setEditingId(null)}>Cancel</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => startEdit(v)}>Edit</button>{" "}
                      {v.status === "Retired" ? (
                        <button onClick={() => handleReactivate(v.id)}>Reactivate</button>
                      ) : (
                        <button
                          onClick={() => handleRetire(v.id)}
                          disabled={v.status === "On Trip"}
                          title={v.status === "On Trip" ? "Cannot retire a vehicle that is On Trip" : undefined}
                        >
                          Retire
                        </button>
                      )}
                    </>
                  )}
                </td>
              )}
            </tr>
          ))}
          {!loading && vehicles.length === 0 && (
            <tr>
              <td colSpan={canManage ? 8 : 7} style={{ padding: "1rem", color: "#9ca3af" }}>
                No vehicles yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
