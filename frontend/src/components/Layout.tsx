import type { ReactNode } from "react";
import Nav from "./Nav";
import MockBanner from "./MockBanner";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div>
      <Nav />
      <MockBanner />
      <main style={{ padding: "1.5rem" }}>{children}</main>
    </div>
  );
}
