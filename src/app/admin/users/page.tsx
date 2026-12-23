import type { Metadata } from "next";
import Link from "next/link";
import { UserToggle } from "@/components/toggle";
import { Empty, formatDate, Page, Pager, Status, Table } from "@/components/ui";
import { label } from "@/lib/rules";
import { listUsers } from "@/lib/services/admin";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Users" };

export default async function Users({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; page?: string }>;
}) {
  const actor = await requirePage("admin");
  const params = await searchParams;
  const { rows, total, page, pages } = await listUsers(actor, params);
  return (
    <Page title="Users" intro={`${total} matching`}>
      <form key={`${params.q}-${params.role}`} className="mb-4 flex flex-wrap gap-2" role="search">
        <input
          name="q"
          defaultValue={params.q}
          className="input max-w-xs"
          placeholder="Name or email"
          aria-label="Search users"
        />
        <select name="role" defaultValue={params.role ?? ""} className="input w-auto" aria-label="Role">
          <option value="">All roles</option>
          {["student", "employer", "admin"].map((r) => (
            <option key={r} value={r}>
              {label(r)}
            </option>
          ))}
        </select>
        <button className="btn-quiet">Search</button>
      </form>
      {rows.length ? (
        <Table head={["Name", "Email", "Role", "Joined", "Status", "Action"]}>
          {rows.map((u) => (
            <tr key={u.id}>
              <td>
                <Link className="link" href={`/admin/users/${u.id}`}>
                  {u.name}
                </Link>
              </td>
              <td>{u.email}</td>
              <td>{label(u.role)}</td>
              <td>{formatDate(u.createdAt)}</td>
              <td>
                <Status value={u.status} />
              </td>
              <td>{u.role !== "admin" && <UserToggle id={u.id} status={u.status} />}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty title="No users match" />
      )}
      <Pager page={page} pages={pages} params={params} path="/admin/users" />
    </Page>
  );
}
