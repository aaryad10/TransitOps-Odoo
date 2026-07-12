import { useEffect, useState, type FormEvent } from "react";
import api, { getErrorMessage } from "../api";
import type { FuelLog, Expense, Vehicle } from "../types";

export default function FuelExpenses() {
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fuelForm, setFuelForm] = useState({ vehicle_id: "", liters: "", cost: "", date: "" });
  const [fuelError, setFuelError] = useState<string | null>(null);
  const [fuelSubmitting, setFuelSubmitting] = useState(false);

  const [expenseForm, setExpenseForm] = useState({ vehicle_id: "", type: "", amount: "", date: "" });
  const [expenseError, setExpenseError] = useState<string | null>(null);
  const [expenseSubmitting, setExpenseSubmitting] = useState(false);

  function load() {
    setLoading(true);
    Promise.all([
      api.get<{ data: FuelLog[] }>("/fuel-logs"),
      api.get<{ data: Expense[] }>("/expenses"),
      api.get<{ data: Vehicle[] }>("/vehicles"),
    ])
      .then(([fRes, eRes, vRes]) => {
        setFuelLogs(fRes.data.data);
        setExpenses(eRes.data.data);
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

  async function handleAddFuelLog(e: FormEvent) {
    e.preventDefault();
    setFuelError(null);
    setFuelSubmitting(true);
    try {
      await api.post("/fuel-logs", { ...fuelForm, vehicle_id: Number(fuelForm.vehicle_id), liters: Number(fuelForm.liters), cost: Number(fuelForm.cost) });
      setFuelForm({ vehicle_id: "", liters: "", cost: "", date: "" });
      load();
    } catch (err) {
      setFuelError(getErrorMessage(err));
    } finally {
      setFuelSubmitting(false);
    }
  }

  async function handleAddExpense(e: FormEvent) {
    e.preventDefault();
    setExpenseError(null);
    setExpenseSubmitting(true);
    try {
      await api.post("/expenses", { ...expenseForm, vehicle_id: Number(expenseForm.vehicle_id), amount: Number(expenseForm.amount) });
      setExpenseForm({ vehicle_id: "", type: "", amount: "", date: "" });
      load();
    } catch (err) {
      setExpenseError(getErrorMessage(err));
    } finally {
      setExpenseSubmitting(false);
    }
  }

  return (
    <div>
      <h1>Fuel &amp; Expenses</h1>
      {error && <div style={{ color: "#b91c1c", marginBottom: "1rem" }}>{error}</div>}
      {loading && <div style={{ color: "#6b7280", marginBottom: "1rem" }}>Loading…</div>}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem" }}>
        <div>
          <h2>Fuel Logs</h2>
          <form onSubmit={handleAddFuelLog} style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
            <select value={fuelForm.vehicle_id} onChange={(e) => setFuelForm({ ...fuelForm, vehicle_id: e.target.value })} required>
              <option value="">Select vehicle</option>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
            </select>
            <input type="number" placeholder="Liters" value={fuelForm.liters} onChange={(e) => setFuelForm({ ...fuelForm, liters: e.target.value })} required />
            <input type="number" placeholder="Cost" value={fuelForm.cost} onChange={(e) => setFuelForm({ ...fuelForm, cost: e.target.value })} required />
            <input type="date" value={fuelForm.date} onChange={(e) => setFuelForm({ ...fuelForm, date: e.target.value })} required />
            <button type="submit" disabled={fuelSubmitting}>{fuelSubmitting ? "Adding…" : "Add Fuel Log"}</button>
            {fuelError && <div style={{ color: "#b91c1c", fontSize: "0.85rem" }}>{fuelError}</div>}
          </form>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb" }}>
                <th>Vehicle</th><th>Liters</th><th>Cost</th><th>Date</th>
              </tr>
            </thead>
            <tbody>
              {fuelLogs.map((f) => (
                <tr key={f.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                  <td>{vehicleLabel(f.vehicle_id)}</td><td>{f.liters}L</td><td>₹{f.cost}</td><td>{f.date}</td>
                </tr>
              ))}
              {!loading && fuelLogs.length === 0 && (
                <tr><td colSpan={4} style={{ padding: "1rem", color: "#9ca3af" }}>No fuel logs yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div>
          <h2>Expenses</h2>
          <form onSubmit={handleAddExpense} style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
            <select value={expenseForm.vehicle_id} onChange={(e) => setExpenseForm({ ...expenseForm, vehicle_id: e.target.value })} required>
              <option value="">Select vehicle</option>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
            </select>
            <select value={expenseForm.type} onChange={(e) => setExpenseForm({ ...expenseForm, type: e.target.value })} required>
              <option value="">Select type</option>
              <option value="toll">Toll</option>
              <option value="maintenance">Maintenance</option>
              <option value="other">Other</option>
            </select>
            <input type="number" placeholder="Amount" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} required />
            <input type="date" value={expenseForm.date} onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })} required />
            <button type="submit" disabled={expenseSubmitting}>{expenseSubmitting ? "Adding…" : "Add Expense"}</button>
            {expenseError && <div style={{ color: "#b91c1c", fontSize: "0.85rem" }}>{expenseError}</div>}
          </form>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb" }}>
                <th>Vehicle</th><th>Type</th><th>Amount</th><th>Date</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                  <td>{vehicleLabel(e.vehicle_id)}</td><td>{e.type}</td><td>₹{e.amount}</td><td>{e.date}</td>
                </tr>
              ))}
              {!loading && expenses.length === 0 && (
                <tr><td colSpan={4} style={{ padding: "1rem", color: "#9ca3af" }}>No expenses yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
