import Link from "next/link";
import { withdrawAction } from "@/app/actions";
import { ApplicationBody } from "@/components/application";
import { ActionForm } from "@/components/form";
import { Page, Status } from "@/components/ui";
import { canWithdraw } from "@/lib/rules";
import { getApplication } from "@/lib/services/applications";
import { orNotFound, requirePage, uuidParam } from "@/lib/session";

export default async function Application({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submitted?: string }>;
}) {
  const actor = await requirePage("student");
  const id = uuidParam((await params).id);
  const data = await orNotFound(getApplication(actor, id));
  const { application, listing, company } = data;
  return (
    <Page
      title={listing.title}
      intro={
        <span className="flex items-center gap-2">
          {company.name} <Status value={application.status} />
        </span>
      }
      actions={
        <Link className="btn-quiet" href={`/internships/${listing.id}`}>
          View listing
        </Link>
      }
    >
      {(await searchParams).submitted && (
        <p role="status" className="badge mb-4">
          Application submitted.
        </p>
      )}
      <ApplicationBody data={data} />
      <div className="mt-6">
        <ActionForm
          action={withdrawAction.bind(null, id)}
          submit="Withdraw application"
          submitClass="btn-danger"
          confirm="Withdraw this application? You cannot apply to this internship again."
          closed={canWithdraw(application.status) ? undefined : <></>}
        />
      </div>
    </Page>
  );
}
