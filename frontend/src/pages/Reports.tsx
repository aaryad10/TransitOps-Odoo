import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import api, { getErrorMessage } from "../api";

type ReportType = "fuel-efficiency" | "operational-cost" | "vehicle-roi";

const REPORT_LABELS: Record<ReportType, string> = {
  "fuel-efficiency": "Fuel Efficiency",
  "operational-cost": "Operational Cost",
  "vehicle-roi": "Vehicle ROI",
};

// Which numeric column to chart per report tab
const CHART_KEY: Record<ReportType, string> = {
  "fuel-efficiency": "efficiency_km_per_liter",
  "operational-cost": "total_cost",
  "vehicle-roi": "roi_pct",
};

export default function Reports() {
  const [activeReport, setActiveReport] = useState<ReportType>("fuel-efficiency");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<{ data: Record<string, unknown>[] }>(`/reports/${activeReport}`)
      .then((res) => setRows(res.data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [activeReport]);

  async function handleExport() {
    setExporting(true);
    setError(null);
    try {
      const res = await api.get<string>("/reports/export.csv", {
        params: { report_type: activeReport },
        responseType: "text",
      });
      const csv = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeReport}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  const chartKey = CHART_KEY[activeReport];
  const chartData = rows.map((r) => ({
    name: String(r.registration_number ?? r.vehicle_id ?? ""),
    value: Number(r[chartKey]) || 0,
  }));

  return (
    <div>
      <h1>Reports</h1>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        {(Object.keys(REPORT_LABELS) as ReportType[]).map((r) => (
          <button
            key={r}
            onClick={() => setActiveReport(r)}
            style={{
              fontWeight: activeReport === r ? 700 : 400,
              background: activeReport === r ? "#101828" : "#fff",
              color: activeReport === r ? "#fff" : "#101828",
              border: "1px solid #e5e7eb",
              borderRadius: 6,
              padding: "0.4rem 0.9rem",
              cursor: "pointer",
            }}
          >
            {REPORT_LABELS[r]}
          </button>
        ))}
        <button onClick={handleExport} disabled={exporting} style={{ marginLeft: "auto" }}>
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </div>

      {error && <div style={{ color: "#b91c1c", marginBottom: "1rem" }}>{error}</div>}
      {loading && <div style={{ color: "#6b7280", marginBottom: "1rem" }}>Loading…</div>}

      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1.5rem" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb" }}>
            {rows[0] ? Object.keys(rows[0]).map((k) => <th key={k}>{k.replace(/_/g, " ")}</th>) : <th>No data</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} style={{ borderBottom: "1px solid #f3f4f6" }}>
              {Object.values(row).map((v, j) => <td key={j}>{String(v)}</td>)}
            </tr>
          ))}
          {!loading && rows.length === 0 && (
            <tr><td style={{ padding: "1rem", color: "#9ca3af" }}>No data for this report yet.</td></tr>
          )}
        </tbody>
      </table>

      {chartData.length > 0 && (
        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem", height: 280 }}>
          <div style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.5rem" }}>
            {REPORT_LABELS[activeReport]} by Vehicle
          </div>
          <ResponsiveContainer width="100%" height="90%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
