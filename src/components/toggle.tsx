import { companyStatusAction, listingRemovedAction, userStatusAction } from "@/app/admin/actions";
import { ActionForm } from "./form";

const toggle = (
  action: Parameters<typeof ActionForm>[0]["action"],
  on: boolean,
  offLabel: string,
  onLabel: string,
  confirm: string,
) => (
  <ActionForm
    key={String(on)}
    action={action}
    submit={on ? onLabel : offLabel}
    submitClass={on ? "btn-quiet" : "btn-danger"}
    confirm={on ? undefined : confirm}
    className="space-y-1"
  />
);

export const UserToggle = ({ id, status }: { id: string; status: string }) =>
  toggle(
    userStatusAction.bind(null, id, status === "active"),
    status !== "active",
    "Suspend",
    "Reactivate",
    "Suspend this account and sign it out?",
  );
export const CompanyToggle = ({ id, status }: { id: string; status: string }) =>
  toggle(
    companyStatusAction.bind(null, id, status === "active"),
    status !== "active",
    "Disable",
    "Reactivate",
    "Disable this company and hide its listings?",
  );
export const ListingToggle = ({ id, removed }: { id: string; removed: boolean }) =>
  toggle(
    listingRemovedAction.bind(null, id, !removed),
    removed,
    "Remove",
    "Restore",
    "Remove this listing from the platform?",
  );
