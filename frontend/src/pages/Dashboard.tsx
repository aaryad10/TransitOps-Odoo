import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import api, { getErrorMessage } from "../api";
import type { DashboardKPIs, Vehicle } from "../types";

const EMPTY_KPIS: DashboardKPIs = {
  active_vehicles: 0,
  available_vehicles: 0,
  in_maintenance: 0,
  active_trips: 0,
  pending_trips: 0,
  drivers_on_duty: 0,
  fleet_utilization_pct: 0,
};

export default function Dashboard() {
  const [kpis, setKpis] = useState<DashboardKPIs>(EMPTY_KPIS);
  const [filters, setFilters] = useState({ type: "", status: "", region: "" });
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      api.get<{ data: DashboardKPIs }>("/dashboard/kpis", { params: filters }),
      api.get<{ data: Vehicle[] }>("/vehicles"),
    ])
      .then(([kpiRes, vehicleRes]) => {
        if (cancelled) return;
        setKpis(kpiRes.data.data);
        setVehicles(vehicleRes.data.data);
      })
      .catch((err) => !cancelled && setError(getErrorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [filters]);

  const vehicleTypes = Array.from(new Set(vehicles.map((v) => v.type))).filter(Boolean);
  const regions = Array.from(new Set(vehicles.map((v) => v.region))).filter(Boolean);

  const statusCounts = ["Available", "On Trip", "In Shop", "Retired"].map((s) => ({
    status: s,
    count: vehicles.filter((v) => v.status === s).length,
  }));

  const cards: { label: string; value: number | string }[] = [
    { label: "Active Vehicles", value: kpis.active_vehicles },
    { label: "Available Vehicles", value: kpis.available_vehicles },
    { label: "In Maintenance", value: kpis.in_maintenance },
    { label: "Active Trips", value: kpis.active_trips },
    { label: "Pending Trips", value: kpis.pending_trips },
    { label: "Drivers On Duty", value: kpis.drivers_on_duty },
    { label: "Fleet Utilization", value: `${kpis.fleet_utilization_pct}%` },
  ];

  return (
    <div>
      <h1>Dashboard</h1>

      <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem" }}>
        <select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
          <option value="">All types</option>
          {vehicleTypes.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All statuses</option>
          {["Available", "On Trip", "In Shop", "Retired"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select value={filters.region} onChange={(e) => setFilters({ ...filters, region: e.target.value })}>
          <option value="">All regions</option>
          {regions.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      {error && <div style={{ color: "#b91c1c", marginBottom: "1rem" }}>{error}</div>}
      {loading && <div style={{ color: "#6b7280", marginBottom: "1rem" }}>Loading…</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "1rem", marginTop: "1rem" }}>
        {cards.map((c) => (
          <div key={c.label} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
            <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>{c.label}</div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>{c.value}</div>
          </div>
        ))}
      </div>

      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem", marginTop: "1.5rem", height: 280 }}>
        <div style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.5rem" }}>Vehicles by Status</div>
        <ResponsiveContainer width="100%" height="90%">
          <BarChart data={statusCounts}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="status" fontSize={12} />
            <YAxis allowDecimals={false} fontSize={12} />
            <Tooltip />
            <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
