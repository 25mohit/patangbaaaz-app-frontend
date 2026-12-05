import type { ReactNode } from "react";
import type { Metadata } from "next";
import AdminShell from "./AdminShell";
import "./admin.css";
export const metadata: Metadata = {
  title: "Operations · PATANGBAAAZ",
  robots: { index: false, follow: false },
};
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
