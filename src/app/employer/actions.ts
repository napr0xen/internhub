"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { field, run, upload, type FormState } from "@/lib/action";
import { APPLICATION_STATUSES, label, LISTING_STATUSES } from "@/lib/rules";
import { AppError } from "@/lib/errors";
import { addNote, scheduleInterview, setApplicationStatus } from "@/lib/services/applications";
import { createListing, duplicateListing, setListingStatus, updateListing } from "@/lib/services/internships";
import { updateCompany } from "@/lib/services/profiles";
import { getActor } from "@/lib/session";

// Each service authorizes the actor itself, so a forged action call gets the same checks as the UI.
const done = () => revalidatePath("/", "layout");
const oneOf = <T extends string>(allowed: readonly T[], value: string) => {
  const match = allowed.find((a) => a === value);
  if (!match) throw new AppError("Choose a valid option.", 422);
  return match;
};

export async function companyAction(_: FormState, data: FormData) {
  return run(async () => {
    await updateCompany((await getActor())!, Object.fromEntries(data), upload(data, "logo"));
    done();
    return "Company profile saved.";
  });
}

export async function createListingAction(_: FormState, data: FormData) {
  return run(async () => {
    const id = await createListing((await getActor())!, Object.fromEntries(data));
    done();
    redirect(`/employer/listings/${id}?created=1`);
  });
}

export async function updateListingAction(id: string, _: FormState, data: FormData) {
  return run(async () => {
    await updateListing((await getActor())!, id, Object.fromEntries(data));
    done();
    return "Listing saved.";
  });
}

export async function listingStatusAction(id: string, status: string, _: FormState) {
  return run(async () => {
    await setListingStatus((await getActor())!, id, oneOf(LISTING_STATUSES, status));
    done();
  });
}

export async function duplicateListingAction(id: string, _: FormState) {
  return run(async () => {
    const copy = await duplicateListing((await getActor())!, id);
    done();
    redirect(`/employer/listings/${copy}`);
  });
}

export async function applicationStatusAction(id: string, _: FormState, data: FormData) {
  return run(async () => {
    const status = oneOf(APPLICATION_STATUSES, field(data, "status"));
    await setApplicationStatus((await getActor())!, id, status);
    done();
    return `Marked as ${label(status).toLowerCase()}. The candidate has been notified.`;
  });
}

export async function interviewAction(id: string, _: FormState, data: FormData) {
  return run(async () => {
    await scheduleInterview((await getActor())!, id, {
      scheduledAt: field(data, "scheduledAt"),
      location: field(data, "location"),
      details: field(data, "details"),
    });
    done();
    return "Interview saved. The candidate has been notified.";
  });
}

export async function noteAction(id: string, _: FormState, data: FormData) {
  return run(async () => {
    await addNote((await getActor())!, id, field(data, "body"));
    done();
    return "Note added.";
  });
}
