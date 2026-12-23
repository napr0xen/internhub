import Link from "next/link";
import { UserToggle } from "@/components/toggle";
import { formatDate, Page, Status } from "@/components/ui";
import { label } from "@/lib/rules";
import { userDetail } from "@/lib/services/admin";
import { orNotFound, requirePage, uuidParam } from "@/lib/session";

export default async function UserDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePage("admin");
  const { user, profile, company, applications } = await orNotFound(userDetail(actor, uuidParam((await params).id)));
  return (
    <Page
      title={user.name}
      intro={user.email}
      narrow
      actions={user.role !== "admin" && <UserToggle id={user.id} status={user.status} />}
    >
      <div className="card space-y-2 text-sm">
        <p>Role: {label(user.role)}</p>
        <p>
          Status: <Status value={user.status} />
        </p>
        <p>Joined: {formatDate(user.createdAt)}</p>
        {company && (
          <p>
            Company:{" "}
            <Link className="link" href={`/admin/companies/${company.id}`}>
              {company.name}
            </Link>
          </p>
        )}
        {profile && (
          <>
            <p>
              Studies:{" "}
              {[profile.degree, profile.major, profile.university].filter(Boolean).join(" · ") || "Not provided"}
            </p>
            <p>Location: {profile.location || "Not provided"}</p>
            <p>Applications submitted: {applications}</p>
          </>
        )}
      </div>
    </Page>
  );
}
