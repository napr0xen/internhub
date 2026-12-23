import type { Metadata } from "next";
import { Empty, formatDateTime, Page, Table } from "@/components/ui";
import { auditTrail } from "@/lib/services/admin";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Audit log" };

export default async function Audit() {
  const rows = await auditTrail(await requirePage("admin"));
  return (
    <Page title="Audit log" intro="Administrator actions, newest 100.">
      {rows.length ? (
        <Table head={["When", "Administrator", "Action", "Target"]}>
          {rows.map(({ entry: e, actor }) => (
            <tr key={e.id}>
              <td>{formatDateTime(e.createdAt)}</td>
              <td>{actor ?? "Deleted account"}</td>
              <td>
                <code>{e.action}</code>
              </td>
              <td>{e.detail}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty title="No administrator actions yet" />
      )}
    </Page>
  );
}
