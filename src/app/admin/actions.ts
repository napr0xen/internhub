"use server";

import { revalidatePath } from "next/cache";
import { run, type FormState } from "@/lib/action";
import { resolveReport, setCompanyStatus, setListingRemoved, setUserStatus } from "@/lib/services/admin";
import { getActor } from "@/lib/session";

// Every service call asserts the admin role from the server-side session.
const act = (work: () => Promise<void>) =>
  run(async () => {
    await work();
    revalidatePath("/", "layout");
  });

export async function userStatusAction(id: string, suspend: boolean, _: FormState) {
  return act(async () => setUserStatus((await getActor())!, id, suspend ? "suspended" : "active"));
}
export async function companyStatusAction(id: string, disable: boolean, _: FormState) {
  return act(async () => setCompanyStatus((await getActor())!, id, disable ? "disabled" : "active"));
}
export async function listingRemovedAction(id: string, removed: boolean, _: FormState) {
  return act(async () => setListingRemoved((await getActor())!, id, removed));
}
export async function resolveReportAction(id: string, _: FormState) {
  return act(async () => resolveReport((await getActor())!, id));
}
