import { useEffect, useState, type FormEvent } from "react";
import api, { getErrorMessage } from "../api";
import type { Driver } from "../types";
import { useAuth } from "../context/AuthContext";

const EMPTY_FORM = {
  name: "",
  license_number: "",
  license_category: "",
  license_expiry_date: "",
  contact_number: "",
  safety_score: "",
};

export default function Drivers() {
  const { user } = useAuth();
  const canManage = user?.role === "fleet_manager" || user?.role === "safety_officer";

  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Partial<Driver>>({});

  function load() {
    setLoading(true);
    setError(null);
    api
      .get<{ data: Driver[] }>("/drivers", { params: statusFilter ? { status: statusFilter } : {} })
      .then((res) => setDrivers(res.data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }

  useEffect(load, [statusFilter]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post("/drivers", { ...form, safety_score: Number(form.safety_score) || 0 });
      setForm(EMPTY_FORM);
      setShowForm(false);
      load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(d: Driver) {
    setEditingId(d.id);
    setEditForm({ contact_number: d.contact_number, safety_score: d.safety_score, status: d.status, license_expiry_date: d.license_expiry_date });
  }

  async function saveEdit(id: number) {
    try {
      await api.patch(`/drivers/${id}`, editForm);
      setEditingId(null);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Drivers</h1>
        {canManage && (
          <button onClick={() => setShowForm((s) => !s)}>{showForm ? "Cancel" : "Add Driver"}</button>
        )}
      </div>

      <div style={{ display: "flex", gap: "0.75rem", margin: "1rem 0" }}>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          {["Available", "On Trip", "Off Duty", "Suspended"].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {canManage && showForm && (
        <form onSubmit={handleCreate} style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem", maxWidth: 720, marginBottom: "1.5rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
          <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input placeholder="License Number" value={form.license_number} onChange={(e) => setForm({ ...form, license_number: e.target.value })} required />
          <input placeholder="License Category (e.g. LMV)" value={form.license_category} onChange={(e) => setForm({ ...form, license_category: e.target.value })} required />
          <label style={{ fontSize: "0.75rem", color: "#6b7280", display: "flex", flexDirection: "column", gap: "0.2rem" }}>
            License Expiry
            <input type="date" value={form.license_expiry_date} onChange={(e) => setForm({ ...form, license_expiry_date: e.target.value })} required />
          </label>
          <input placeholder="Contact Number" value={form.contact_number} onChange={(e) => setForm({ ...form, contact_number: e.target.value })} required />
          <input type="number" placeholder="Safety Score" value={form.safety_score} onChange={(e) => setForm({ ...form, safety_score: e.target.value })} />
          <button type="submit" disabled={submitting} style={{ gridColumn: "span 3" }}>
            {submitting ? "Adding…" : "Add Driver"}
          </button>
          {formError && <div style={{ gridColumn: "span 3", color: "#b91c1c", fontSize: "0.85rem" }}>{formError}</div>}
        </form>
      )}

      {error && <div style={{ color: "#b91c1c", marginBottom: "1rem" }}>{error}</div>}
      {loading && <div style={{ color: "#6b7280", marginBottom: "1rem" }}>Loading…</div>}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb" }}>
            <th>Name</th>
            <th>License No.</th>
            <th>Category</th>
            <th>Expiry Date</th>
            <th>Contact</th>
            <th>Safety Score</th>
            <th>Status</th>
            {canManage && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {drivers.map((d) => (
            <tr key={d.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
              <td>{d.name}</td>
              <td>{d.license_number}</td>
              <td>{d.license_category}</td>
              <td style={{ color: d.license_valid === false ? "#b91c1c" : undefined, fontWeight: d.license_valid === false ? 600 : undefined }}>
                {editingId === d.id ? (
                  <input type="date" value={editForm.license_expiry_date ?? ""} onChange={(e) => setEditForm({ ...editForm, license_expiry_date: e.target.value })} />
                ) : (
                  <>{d.license_expiry_date}{d.license_valid === false ? " (expired)" : ""}</>
                )}
              </td>
              <td>{d.contact_number}</td>
              <td>{editingId === d.id ? <input type="number" value={editForm.safety_score ?? 0} onChange={(e) => setEditForm({ ...editForm, safety_score: Number(e.target.value) })} /> : d.safety_score}</td>
              <td>
                {editingId === d.id ? (
                  <select value={editForm.status ?? d.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value as Driver["status"] })}>
                    {["Available", "On Trip", "Off Duty", "Suspended"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                ) : (
                  <span style={{
                    padding: "0.1rem 0.5rem", borderRadius: 4, fontSize: "0.75rem",
                    background: d.status === "Available" ? "#dcfce7" : d.status === "On Trip" ? "#dbeafe" : d.status === "Suspended" ? "#fee2e2" : "#f3f4f6",
                    color: d.status === "Available" ? "#166534" : d.status === "On Trip" ? "#1e40af" : d.status === "Suspended" ? "#b91c1c" : "#6b7280",
                  }}>
                    {d.status}
                  </span>
                )}
              </td>
              {canManage && (
                <td>
                  {editingId === d.id ? (
                    <>
                      <button onClick={() => saveEdit(d.id)}>Save</button>{" "}
                      <button onClick={() => setEditingId(null)}>Cancel</button>
                    </>
                  ) : (
                    <button onClick={() => startEdit(d)}>Edit</button>
                  )}
                </td>
              )}
            </tr>
          ))}
          {!loading && drivers.length === 0 && (
            <tr>
              <td colSpan={canManage ? 8 : 7} style={{ padding: "1rem", color: "#9ca3af" }}>
                No drivers yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
