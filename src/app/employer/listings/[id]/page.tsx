import Link from "next/link";
import { duplicateListingAction, listingStatusAction, updateListingAction } from "../../actions";
import { ActionForm } from "@/components/form";
import { ListingFields } from "@/components/listing-fields";
import { Page, Status } from "@/components/ui";
import { LISTING_TRANSITIONS, today, type ListingStatus } from "@/lib/rules";
import { ownedListing } from "@/lib/services/internships";
import { orNotFound, requirePage, uuidParam } from "@/lib/session";

const VERBS: Record<ListingStatus, string> = {
  draft: "Move to draft",
  published: "Publish",
  paused: "Pause",
  closed: "Close",
  archived: "Archive",
};

export default async function ManageListing({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const actor = await requirePage("employer");
  const id = uuidParam((await params).id);
  const l = await orNotFound(ownedListing(actor, id));
  return (
    <Page
      title={l.title}
      intro={
        <span className="flex items-center gap-2">
          <Status value={l.removed ? "removed" : l.status} />
          {l.status === "published" && l.deadline && l.deadline < today() && "Deadline passed: hidden from students"}
        </span>
      }
      actions={
        <>
          <Link className="btn-quiet" href={`/internships/${id}`}>
            Preview
          </Link>
          <Link className="btn-quiet" href={`/employer/applications?internship=${id}`}>
            Applications
          </Link>
        </>
      }
    >
      {(await searchParams).created && (
        <p role="status" className="badge mb-4">
          Draft saved. Publish it when you are ready.
        </p>
      )}
      {l.removed && (
        <p role="alert" className="card mb-4 border-red-200 text-sm">
          Moderators removed this listing. Students cannot see it.
        </p>
      )}
      <div className="mb-6 flex flex-wrap items-start gap-2">
        {LISTING_TRANSITIONS[l.status].map((next) => (
          <ActionForm
            key={`${l.status}-${next}`}
            action={listingStatusAction.bind(null, id, next)}
            submit={VERBS[next]}
            submitClass={next === "published" ? "btn" : "btn-quiet"}
            confirm={next === "archived" ? "Archive this listing? It cannot be reopened." : undefined}
            className="max-w-sm space-y-2"
          />
        ))}
        <ActionForm
          action={duplicateListingAction.bind(null, id)}
          submit="Duplicate"
          submitClass="btn-quiet"
          className=""
        />
      </div>
      {l.status !== "archived" && (
        <div className="card max-w-3xl">
          <ActionForm action={updateListingAction.bind(null, id)} submit="Save changes">
            <ListingFields listing={l as Parameters<typeof ListingFields>[0]["listing"]} />
          </ActionForm>
        </div>
      )}
    </Page>
  );
}
