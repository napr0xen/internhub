import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "../../src/lib/actor.ts";
import { closeDb, getDb, schema } from "../../src/lib/db/index.ts";
import { today } from "../../src/lib/rules.ts";
import * as accounts from "../../src/lib/services/accounts.ts";
import * as admin from "../../src/lib/services/admin.ts";
import * as apps from "../../src/lib/services/applications.ts";
import * as listings from "../../src/lib/services/internships.ts";
import { listNotifications, markRead } from "../../src/lib/services/notifications.ts";
import * as profiles from "../../src/lib/services/profiles.ts";

const PASSWORD = "integration-test-pw";
const pdf = (name = "cv.pdf", body = "%PDF-1.4 test") => new File([body], name);
const actorOf = async (s: { token: string }) => (await accounts.actorFromToken(s.token))!;
const status = (n: number) => expect.objectContaining({ status: n });
const newStudent = async (email: string) =>
  actorOf(await accounts.register({ role: "student", name: email.split("@")[0], email, password: PASSWORD }));

let student: Actor, other: Actor, acme: Actor, rival: Actor, root: Actor;
let listingId: string, applicationId: string, resumeId: string;

const draft = {
  title: "Platform Engineering Intern",
  category: "Software Engineering",
  location: "Lisbon",
  arrangement: "hybrid",
  durationWeeks: "12",
  monthlyPay: "1200",
  skills: "TypeScript, PostgreSQL",
  questions: "Why this role?",
  description: "Work on the delivery platform with a mentor for a whole quarter.",
  deadline: today(30),
};

beforeAll(async () => {
  const person = (email: string) =>
    accounts.register({ role: "student", name: email.split("@")[0], email, password: PASSWORD, skills: "typescript" });
  const firm = (email: string, companyName: string) =>
    accounts.register({ role: "employer", name: "Recruiter", email, password: PASSWORD, companyName });
  student = await actorOf(await person("ana@example.test"));
  other = await actorOf(await person("ben@example.test"));
  acme = await actorOf(await firm("hr@acme.test", "Acme"));
  rival = await actorOf(await firm("hr@rival.test", "Rival"));
  await accounts.createAdmin({ name: "Root", email: "root@example.test", password: PASSWORD });
  root = await actorOf(await accounts.login("root@example.test", PASSWORD));
});
afterAll(closeDb);

describe("accounts", () => {
  it("rejects duplicates, admin self-registration and wrong passwords", async () => {
    const input = { role: "student", name: "A", email: "ANA@example.test", password: PASSWORD };
    await expect(accounts.register(input)).rejects.toEqual(status(409));
    const asAdmin = { ...input, email: "x@example.test", role: "admin" };
    await expect(accounts.register(asAdmin)).rejects.toEqual(status(422));
    await expect(accounts.login("ana@example.test", "nope-nope-nope")).rejects.toEqual(status(401));
    await expect(accounts.login("nobody@example.test", PASSWORD)).rejects.toEqual(status(401));
  });
  it("ignores expired and unknown sessions", async () => {
    const session = await accounts.login("ben@example.test", PASSWORD);
    expect(await accounts.actorFromToken("forged")).toBe(null);
    await getDb()
      .update(schema.sessions)
      .set({ expiresAt: new Date(0) })
      .where(eq(schema.sessions.userId, other.id));
    expect(await accounts.actorFromToken(session.token)).toBe(null);
  });
  it("rate limits repeated attempts", async () => {
    await accounts.rateLimit("probe", 2, 60);
    await accounts.rateLimit("probe", 2, 60);
    await expect(accounts.rateLimit("probe", 2, 60)).rejects.toEqual(status(429));
  });
  it("resets a password once and signs out old sessions", async () => {
    const email = "reset@example.test";
    const session = await accounts.register({ role: "student", name: "R", email, password: PASSWORD });
    const lines: string[] = [];
    const original = console.log;
    console.log = (line: string) => void lines.push(line);
    try {
      await accounts.requestPasswordReset(email);
    } finally {
      console.log = original;
    }
    const token = lines.join().match(/token=([\w-]+)/)![1];
    await accounts.resetPassword(token, "brand-new-password");
    await expect(accounts.resetPassword(token, "another-password-1")).rejects.toEqual(status(400));
    expect(await accounts.actorFromToken(session.token)).toBe(null);
    await expect(accounts.login(email, "brand-new-password")).resolves.toBeTruthy();
  });
});

describe("review regressions", () => {
  it("kills outstanding reset links when the password changes", async () => {
    const email = "change@example.test";
    const user = await newStudent(email);
    const lines: string[] = [];
    const original = console.log;
    console.log = (line: string) => void lines.push(line);
    try {
      await accounts.requestPasswordReset(email);
    } finally {
      console.log = original;
    }
    await accounts.changePassword(user, PASSWORD, "changed-password-1");
    const token = lines.join().match(/token=([\w-]+)/)![1];
    await expect(accounts.resetPassword(token, "attacker-password")).rejects.toEqual(status(400));
  });
  it("survives absurd date filters", async () => {
    await expect(listings.searchListings({ posted: "1000000", closing: "100000000" })).resolves.toBeTruthy();
  });
});

describe("listings", () => {
  it("lets only employers create, and keeps drafts private", async () => {
    await expect(listings.createListing(student, draft)).rejects.toEqual(status(403));
    listingId = await listings.createListing(acme, draft);
    await expect(listings.getListing(null, listingId)).rejects.toEqual(status(404));
    expect((await listings.searchListings({ q: "Platform" })).total).toBe(0);
  });
  it("blocks another company from reading or changing it", async () => {
    await expect(listings.ownedListing(rival, listingId)).rejects.toEqual(status(404));
    await expect(listings.updateListing(rival, listingId, draft)).rejects.toEqual(status(404));
    await expect(listings.setListingStatus(rival, listingId, "published")).rejects.toEqual(status(404));
    await expect(listings.duplicateListing(rival, listingId)).rejects.toEqual(status(404));
  });
  it("publishes, updates and becomes searchable by title, company, skill and filters", async () => {
    await listings.setListingStatus(acme, listingId, "published");
    await listings.updateListing(acme, listingId, { ...draft, openings: "2" });
    for (const q of ["platform", "Acme", "postgresql", "mentoring"])
      expect((await listings.searchListings({ q })).total, q).toBe(1);
    expect((await listings.searchListings({ arrangement: "remote" })).total).toBe(0);
    const filtered = { minPay: "1000", location: "lis", maxWeeks: "12", paid: "1" };
    expect((await listings.searchListings(filtered)).total).toBe(1);
    expect((await listings.searchListings({ q: "100%_" })).total).toBe(0);
    expect((await listings.recommendedListings(student))[0].matched).toEqual(["TypeScript"]);
  });
  it("saves idempotently and unsaves", async () => {
    await listings.setSaved(student, listingId, true);
    await listings.setSaved(student, listingId, true);
    expect(await listings.savedListings(student)).toHaveLength(1);
    await listings.setSaved(student, listingId, false);
    expect(await listings.savedListings(student)).toHaveLength(0);
    await listings.setSaved(student, listingId, true);
  });
});

describe("applications and documents", () => {
  it("validates the file and the screening answers", async () => {
    const big = pdf("big.pdf", `%PDF-${"0".repeat(4 * 1024 * 1024)}`);
    for (const input of [
      { answers: ["Because"] },
      { resume: pdf("cv.pdf", "<html>"), answers: ["x"] },
      { resume: pdf() },
      { resume: big, answers: ["x"] },
    ])
      await expect(apps.apply(student, listingId, input)).rejects.toEqual(status(422));
  });
  it("submits once, notifies both sides and prevents duplicates", async () => {
    applicationId = await apps.apply(student, listingId, {
      resume: pdf(),
      coverLetter: "Hello",
      answers: ["Because"],
    });
    await expect(apps.apply(student, listingId, { answers: ["Again"] })).rejects.toEqual(status(409));
    expect((await listNotifications(student)).map((n) => n.title)).toContain("Application submitted");
    expect((await listNotifications(acme)).map((n) => n.title)).toContain("New application received");
    expect(await listNotifications(rival)).toHaveLength(0);
    resumeId = (await profiles.getStudentProfile(student.id)).resumeId!;
  });
  it("keeps the resume private to its owner and the receiving company", async () => {
    await expect(profiles.readDocument(student, resumeId)).resolves.toBeTruthy();
    await expect(profiles.readDocument(acme, resumeId)).resolves.toBeTruthy();
    for (const intruder of [null, other, rival, root])
      await expect(profiles.readDocument(intruder, resumeId)).rejects.toEqual(status(404));
  });
  it("hides the application from everyone else", async () => {
    await expect(apps.getApplication(rival, applicationId)).rejects.toEqual(status(404));
    await expect(apps.getApplication(other, applicationId)).rejects.toEqual(status(404));
    await expect(apps.setApplicationStatus(rival, applicationId, "rejected")).rejects.toEqual(status(404));
    await expect(apps.addNote(rival, applicationId, "x")).rejects.toEqual(status(404));
    await expect(apps.setApplicationStatus(student, applicationId, "accepted")).rejects.toEqual(status(403));
    await expect(apps.addNote(student, applicationId, "x")).rejects.toEqual(status(403));
    expect(await apps.companyApplications(rival)).toHaveLength(0);
  });
  it("never returns internal notes to the student", async () => {
    await apps.addNote(acme, applicationId, "Strong portfolio, secret-marker");
    const view = await apps.getApplication(student, applicationId);
    expect(view.employer).toBe(null);
    expect(JSON.stringify(view)).not.toContain("secret-marker");
  });
  it("enforces the lifecycle and records history, interview and notifications", async () => {
    await expect(apps.setApplicationStatus(acme, applicationId, "accepted")).rejects.toEqual(status(409));
    await apps.setApplicationStatus(acme, applicationId, "shortlisted");
    const past = { scheduledAt: "2000-01-01T10:00", location: "x" };
    await expect(apps.scheduleInterview(acme, applicationId, past)).rejects.toEqual(status(422));
    await apps.scheduleInterview(acme, applicationId, { scheduledAt: `${today(5)}T10:00`, location: "Video call" });
    const view = await apps.getApplication(student, applicationId);
    expect(view.application.status).toBe("interview");
    expect(view.events.map((e) => e.status)).toEqual(["submitted", "shortlisted", "interview"]);
    expect((await listNotifications(student)).map((n) => n.title)).toContain("Interview scheduled");
    const stats = await apps.employerAnalytics(acme, 30);
    expect([stats.total, stats.shortlisted, stats.counts.interview]).toEqual([1, 1, 1]);
  });
  it("lets only one of two concurrent decisions win", async () => {
    const results = await Promise.allSettled([
      apps.setApplicationStatus(acme, applicationId, "accepted"),
      apps.setApplicationStatus(acme, applicationId, "rejected"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });
  it("marks only your own notifications as read", async () => {
    const [mine] = await listNotifications(student);
    expect(await markRead(other, [mine.id])).toHaveLength(0);
    expect(await markRead(student, [mine.id])).toHaveLength(1);
  });
  it("revokes resume access when the student withdraws", async () => {
    const id = await apps.apply(other, listingId, { resume: pdf(), answers: ["Yes"] });
    const cv = (await profiles.getStudentProfile(other.id)).resumeId!;
    await expect(profiles.readDocument(acme, cv)).resolves.toBeTruthy();
    await apps.withdraw(other, id);
    await expect(profiles.readDocument(acme, cv)).rejects.toEqual(status(404));
    const view = await apps.getApplication(acme, id);
    expect(view.employer!.candidate).toBe(null);
    expect(JSON.stringify(view.employer)).not.toContain("ben@example.test");
    await expect(apps.withdraw(other, id)).rejects.toEqual(status(409));
  });
  it("keeps the submitted resume when the profile one is replaced", async () => {
    await profiles.setStudentFile(student, "resume", pdf("new.pdf"));
    await expect(profiles.readDocument(acme, resumeId)).resolves.toBeTruthy();
    const next = (await profiles.getStudentProfile(student.id)).resumeId!;
    await expect(profiles.readDocument(acme, next)).rejects.toEqual(status(404));
  });
  it("drops an unused resume when a new one is sent with an application", async () => {
    const fresh = await newStudent("fresh@example.test");
    await profiles.setStudentFile(fresh, "resume", pdf("old.pdf"));
    const old = (await profiles.getStudentProfile(fresh.id)).resumeId!;
    await apps.apply(fresh, listingId, { resume: pdf("sent.pdf"), answers: ["x"] });
    await expect(profiles.readDocument(fresh, old)).rejects.toEqual(status(404));
  });
  it("stops applications after the deadline", async () => {
    const setDeadline = (deadline: string) =>
      getDb().update(schema.internships).set({ deadline }).where(eq(schema.internships.id, listingId));
    await setDeadline(today(-1));
    const late = await newStudent("late@example.test");
    await expect(apps.apply(late, listingId, { resume: pdf(), answers: ["x"] })).rejects.toEqual(status(409));
    expect((await listings.searchListings({})).total).toBe(0);
    await setDeadline(today(2));
  });
  it("sends one deadline reminder per saved listing", async () => {
    const saver = await newStudent("saver@example.test");
    await listings.setSaved(saver, listingId, true);
    await apps.ensureDeadlineReminders(saver);
    await apps.ensureDeadlineReminders(saver);
    const reminders = (await listNotifications(saver)).filter((n) => n.title === "Deadline approaching");
    expect(reminders).toHaveLength(1);
  });
});

describe("administration", () => {
  it("is closed to everyone else", async () => {
    for (const a of [student, acme]) {
      await expect(admin.overview(a)).rejects.toEqual(status(403));
      await expect(admin.listUsers(a, {})).rejects.toEqual(status(403));
      await expect(admin.setUserStatus(a, other.id, "suspended")).rejects.toEqual(status(403));
      await expect(admin.setCompanyStatus(a, rival.companyId!, "disabled")).rejects.toEqual(status(403));
      await expect(admin.setListingRemoved(a, listingId, true)).rejects.toEqual(status(403));
    }
  });
  it("reports real figures", async () => {
    const o = await admin.overview(root);
    expect([o.companies, o.internships, o.activeInternships, o.applications]).toEqual([2, 1, 1, 3]);
    expect((await admin.trends(root)).months).toHaveLength(6);
    expect((await admin.recentActivity(root)).length).toBeGreaterThan(0);
    expect((await admin.listUsers(root, { q: "ana", role: "student" })).total).toBe(1);
  });
  it("suspends an account immediately and audits it", async () => {
    const session = await accounts.login("late@example.test", PASSWORD);
    const late = await actorOf(session);
    await admin.setUserStatus(root, late.id, "suspended");
    expect(await accounts.actorFromToken(session.token)).toBe(null);
    await expect(accounts.login("late@example.test", PASSWORD)).rejects.toEqual(status(403));
    await expect(admin.setUserStatus(root, root.id, "suspended")).rejects.toEqual(status(403));
    expect((await admin.auditTrail(root))[0].entry.action).toBe("user.suspend");
  });
  it("handles a report and removes the listing from public view", async () => {
    await listings.reportListing(other, listingId, "This asks applicants to pay a fee.");
    await expect(listings.reportListing(other, listingId, "Reporting it again now.")).rejects.toEqual(status(409));
    const [{ report }] = await admin.listReports(root);
    await admin.setListingRemoved(root, listingId, true);
    await admin.resolveReport(root, report.id);
    expect((await listings.searchListings({})).total).toBe(0);
    await expect(listings.setListingStatus(acme, listingId, "paused")).resolves.toBeUndefined();
    await expect(listings.setListingStatus(acme, listingId, "published")).rejects.toEqual(status(403));
    await expect(listings.duplicateListing(acme, listingId)).rejects.toEqual(status(403));
  });
  it("disables a company: its recruiters lose access", async () => {
    await admin.setCompanyStatus(root, rival.companyId!, "disabled");
    const fresh = await actorOf(await accounts.login("hr@rival.test", PASSWORD));
    await expect(listings.createListing(fresh, draft)).rejects.toEqual(status(403));
  });
  it("deletes a student account with its files and applications", async () => {
    await expect(accounts.deleteAccount(student, "wrong-password-1")).rejects.toEqual(status(403));
    await accounts.deleteAccount(student, PASSWORD);
    await expect(profiles.readDocument(acme, resumeId)).rejects.toEqual(status(404));
    expect((await apps.companyApplications(acme)).map((a) => a.studentName)).toEqual(["fresh", "ben"]);
  });
});
