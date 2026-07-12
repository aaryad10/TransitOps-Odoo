import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Nav.css";

const ALL_LINKS = [
  { to: "/dashboard", label: "Dashboard", roles: ["fleet_manager", "driver", "safety_officer", "financial_analyst"] },
  { to: "/vehicles", label: "Vehicles", roles: ["fleet_manager", "driver", "safety_officer"] },
  { to: "/drivers", label: "Drivers", roles: ["fleet_manager", "safety_officer"] },
  { to: "/trips", label: "Trips", roles: ["fleet_manager", "driver"] },
  { to: "/maintenance", label: "Maintenance", roles: ["fleet_manager"] },
  { to: "/fuel-expenses", label: "Fuel & Expenses", roles: ["fleet_manager", "financial_analyst"] },
  { to: "/reports", label: "Reports", roles: ["financial_analyst", "fleet_manager"] },
];

export default function Nav() {
  const { user, logout } = useAuth();

  const visibleLinks = ALL_LINKS.filter(
    (link) => !user || link.roles.includes(user.role)
  );

  return (
    <nav className="nav">
      <div className="nav-brand">TransitOps</div>
      <ul className="nav-links">
        {visibleLinks.map((link) => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
      {user && (
        <div className="nav-user">
          <span>
            {user.name} <em>({user.role.replace("_", " ")})</em>
          </span>
          <button onClick={logout}>Logout</button>
        </div>
      )}
    </nav>
  );
}
