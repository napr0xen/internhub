import type { ReactNode } from "react";
import { requirePage } from "@/lib/session";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requirePage("admin");
  return children;
}
