"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { field, run, upload, type FormState } from "@/lib/action";
import { assertRole } from "@/lib/actor";
import { AppError } from "@/lib/errors";
import { clearSessionCookie, clientIp, getActor, home, sessionToken, setSessionCookie } from "@/lib/session";
import * as accounts from "@/lib/services/accounts";
import { apply, withdraw } from "@/lib/services/applications";
import { getListing, reportListing, setSaved } from "@/lib/services/internships";
import { markRead } from "@/lib/services/notifications";
import * as profiles from "@/lib/services/profiles";
import { email as emailAddress, parse } from "@/lib/validation";

const actor = async () => {
  const a = await getActor();
  assertRole(a, "student", "employer", "admin");
  return a;
};
const done = () => revalidatePath("/", "layout");

export async function loginAction(_: FormState, data: FormData) {
  return run(async () => {
    const email = field(data, "email").trim().toLowerCase();
    // The strict limit includes the address, so a stranger cannot lock someone out with ten wrong passwords.
    // The higher per-email ceiling still bounds guessing spread across many addresses.
    const ip = await clientIp();
    await accounts.rateLimit(`login-ip:${ip}`, 100, 900);
    await accounts.rateLimit(`login:${email}:${ip}`, 10, 900);
    await accounts.rateLimit(`login-email:${email}`, 100, 900);
    const session = await accounts.login(email, field(data, "password"));
    await setSessionCookie(session);
    redirect(home(session.role));
  });
}

export async function registerAction(_: FormState, data: FormData) {
  return run(async () => {
    await accounts.rateLimit(`register:${await clientIp()}`, Number(process.env.REGISTER_LIMIT) || 10, 3600);
    if (!data.get("consent")) throw new AppError("Please accept the privacy notice to continue.", 422);
    const session = await accounts.register(Object.fromEntries(data));
    await setSessionCookie(session);
    redirect(session.role === "student" ? "/student/profile?welcome=1" : "/employer/company?welcome=1");
  });
}

export async function logoutAction() {
  const token = await sessionToken();
  if (token) await accounts.logout(token);
  await clearSessionCookie();
  redirect("/");
}

export async function forgotPasswordAction(_: FormState, data: FormData) {
  return run(async () => {
    await accounts.rateLimit(`reset:${await clientIp()}`, 5, 900);
    const email = parse(emailAddress, field(data, "email"));
    await accounts.rateLimit(`reset-email:${email}`, 3, 900);
    // Sent after the response, so timing does not reveal whether the account exists.
    after(() => accounts.requestPasswordReset(email).catch((error) => console.error("Password reset failed:", error)));
    return "If an account exists for that address, a reset link is on its way.";
  });
}

export async function resetPasswordAction(token: string, _: FormState, data: FormData) {
  return run(async () => {
    await accounts.rateLimit(`reset-use:${await clientIp()}`, 10, 900);
    await accounts.resetPassword(token, field(data, "password"));
    redirect("/login?reset=1");
  });
}

export async function changePasswordAction(_: FormState, data: FormData) {
  return run(async () => {
    const a = await actor();
    await accounts.rateLimit(`password:${a.id}`, 10, 900);
    await setSessionCookie(await accounts.changePassword(a, field(data, "currentPassword"), field(data, "password")));
    return "Password changed. Other devices have been signed out.";
  });
}

export async function deleteAccountAction(_: FormState, data: FormData) {
  return run(async () => {
    const a = await actor();
    await accounts.rateLimit(`delete:${a.id}`, 5, 900);
    await accounts.deleteAccount(a, field(data, "password"));
    await clearSessionCookie();
    redirect("/");
  });
}

export async function profileAction(_: FormState, data: FormData) {
  return run(async () => {
    await profiles.updateStudentProfile(await actor(), Object.fromEntries(data));
    done();
    return "Profile saved.";
  });
}

export async function studentFileAction(kind: "resume" | "photo", _: FormState, data: FormData) {
  return run(async () => {
    const file = upload(data, kind);
    if (!file) throw new AppError("Choose a file first.", 422, { [kind]: "Choose a file." });
    await profiles.setStudentFile(await actor(), kind === "photo" ? "photo" : "resume", file);
    done();
    return "Uploaded.";
  });
}

export async function removeStudentFileAction(kind: "resume" | "photo") {
  await profiles.setStudentFile(await actor(), kind === "photo" ? "photo" : "resume", null);
  done();
}

export async function saveAction(internshipId: string, saved: boolean, _: FormState) {
  return run(async () => {
    const a = await actor();
    await setSaved(a, internshipId, saved);
    done();
    // Unsaving a closed listing removes the student's only way to view it.
    if (!saved)
      await getListing(a, internshipId).catch((error) => {
        if (error instanceof AppError) redirect("/student/saved");
        throw error;
      });
  });
}

export async function applyAction(internshipId: string, _: FormState, data: FormData) {
  return run(async () => {
    const a = await actor();
    await accounts.rateLimit(`apply:${a.id}`, 30, 3600);
    const answers = [0, 1, 2, 3, 4].map((i) => field(data, `answer${i}`));
    const id = await apply(a, internshipId, {
      coverLetter: field(data, "coverLetter"),
      answers,
      resume: upload(data, "resume"),
    });
    done();
    redirect(`/student/applications/${id}?submitted=1`);
  });
}

export async function withdrawAction(applicationId: string, _: FormState) {
  return run(async () => {
    await withdraw(await actor(), applicationId);
    done();
    return "Application withdrawn.";
  });
}

export async function reportAction(internshipId: string, _: FormState, data: FormData) {
  return run(async () => {
    const a = await actor();
    await accounts.rateLimit(`report:${a.id}`, 10, 3600);
    await reportListing(a, internshipId, field(data, "reason"));
    return "Thank you. A moderator will review this listing.";
  });
}

export async function openNotificationAction(id: string) {
  const [row] = await markRead(await actor(), [id]);
  done();
  if (row) redirect(row.link);
}

export async function markAllReadAction() {
  await markRead(await actor());
  done();
}
