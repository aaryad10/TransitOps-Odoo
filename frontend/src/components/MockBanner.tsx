import { useEffect, useState } from "react";
import { getBackendStatus, subscribeBackendStatus, type BackendStatus } from "../mock/mockApi";

export default function MockBanner() {
  const [status, setStatus] = useState<BackendStatus>(getBackendStatus());

  useEffect(() => {
    const unsubscribe = subscribeBackendStatus(setStatus);
    return () => unsubscribe();
  }, []);

  if (status !== "mock") return null;

  return (
    <div
      style={{
        background: "#fef3c7",
        color: "#92400e",
        fontSize: "0.8rem",
        padding: "0.4rem 1.5rem",
        borderBottom: "1px solid #fde68a",
      }}
    >
      Using mock data — the backend at <code>{import.meta.env.VITE_API_URL}</code> isn't reachable, so
      you're viewing offline sample data. Everything you do here works, but nothing is saved to a real server.
    </div>
  );
}
