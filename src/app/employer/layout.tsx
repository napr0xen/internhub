import type { ReactNode } from "react";
import { Page } from "@/components/ui";
import { requirePage } from "@/lib/session";

export default async function EmployerLayout({ children }: { children: ReactNode }) {
  const actor = await requirePage("employer");
  if (actor.companyStatus !== "active")
    return (
      <Page title="Company account disabled" narrow>
        <p>
          An administrator has disabled your company, so recruiting tools are unavailable. Contact the platform
          administrator.
        </p>
      </Page>
    );
  return children;
}
