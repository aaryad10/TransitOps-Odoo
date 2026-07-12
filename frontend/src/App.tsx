import type { ReactElement } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Vehicles from "./pages/Vehicles";
import Drivers from "./pages/Drivers";
import Trips from "./pages/Trips";
import Maintenance from "./pages/Maintenance";
import FuelExpenses from "./pages/FuelExpenses";
import Reports from "./pages/Reports";

function withLayout(element: ReactElement) {
  return (
    <ProtectedRoute>
      <Layout>{element}</Layout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={withLayout(<Dashboard />)} />
          <Route path="/vehicles" element={withLayout(<Vehicles />)} />
          <Route path="/drivers" element={withLayout(<Drivers />)} />
          <Route path="/trips" element={withLayout(<Trips />)} />
          <Route path="/maintenance" element={withLayout(<Maintenance />)} />
          <Route path="/fuel-expenses" element={withLayout(<FuelExpenses />)} />
          <Route path="/reports" element={withLayout(<Reports />)} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
