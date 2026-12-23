import { and, asc, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { assertRole, employerCompany, type Actor } from "../actor.ts";
import { getDb, schema } from "../db/index.ts";
import { AppError, notFound } from "../errors.ts";
import { APPLICATION_STATUSES, canTransition, canWithdraw, isOpen, label, type ApplicationStatus } from "../rules.ts";
import { notify, notifyCompany } from "./notifications.ts";
import { discard, storeDocument, type Upload } from "./profiles.ts";

const {
  applications,
  applicationEvents,
  applicationNotes,
  interviews,
  internships,
  companies,
  studentProfiles,
  users,
  documents,
  notifications,
  savedInternships,
} = schema;

export async function apply(
  actor: Actor,
  internshipId: string,
  input: { coverLetter?: string; answers?: string[]; resume?: Upload | null },
) {
  assertRole(actor, "student");
  return getDb().transaction(async (tx) => {
    const [row] = await tx
      .select({ listing: internships, companyStatus: companies.status })
      .from(internships)
      .innerJoin(companies, eq(companies.id, internships.companyId))
      .where(eq(internships.id, internshipId))
      .for("share", { of: internships });
    if (!row || !isOpen(row.listing, row.companyStatus))
      throw new AppError("This internship is not accepting applications.", 409);

    const coverLetter = (input.coverLetter ?? "").trim();
    if (coverLetter.length > 5000)
      throw new AppError("The cover letter is too long.", 422, { coverLetter: "Keep it under 5000 characters." });
    const fields: Record<string, string> = {};
    const answers = row.listing.questions.map((question, i) => {
      const answer = (input.answers?.[i] ?? "").trim();
      if (!answer || answer.length > 2000) fields[`answer${i}`] = "Answer in 1 to 2000 characters.";
      return { question, answer };
    });
    if (Object.keys(fields).length) throw new AppError("Please answer all questions.", 422, fields);

    const [profile] = await tx.select().from(studentProfiles).where(eq(studentProfiles.userId, actor.id)).for("update");
    let resumeId = profile.resumeId;
    const replaced = input.resume?.size ? profile.resumeId : null;
    if (input.resume?.size) {
      resumeId = await storeDocument(tx, actor.id, "resume", input.resume);
      await tx.update(studentProfiles).set({ resumeId }).where(eq(studentProfiles.userId, actor.id));
    }
    if (!resumeId) throw new AppError("Attach your resume as a PDF.", 422, { resume: "A PDF resume is required." });

    const [created] = await tx
      .insert(applications)
      .values({ internshipId, studentId: actor.id, coverLetter, resumeId, answers })
      .onConflictDoNothing()
      .returning({ id: applications.id });
    if (!created) throw new AppError("You have already applied to this internship.", 409);
    await discard(tx, replaced);
    await tx.insert(applicationEvents).values({ applicationId: created.id, status: "submitted" });
    await notify(tx, [actor.id], {
      title: "Application submitted",
      body: row.listing.title,
      link: `/student/applications/${created.id}`,
    });
    await notifyCompany(tx, row.listing.companyId, {
      title: "New application received",
      body: `${actor.name} applied for ${row.listing.title}`,
      link: `/employer/applications/${created.id}`,
    });
    return created.id;
  });
}

const summary = {
  id: applications.id,
  status: applications.status,
  createdAt: applications.createdAt,
  updatedAt: applications.updatedAt,
  internshipId: internships.id,
  title: internships.title,
  companyName: companies.name,
  studentName: users.name,
};
const summaries = () =>
  getDb()
    .select(summary)
    .from(applications)
    .innerJoin(internships, eq(internships.id, applications.internshipId))
    .innerJoin(companies, eq(companies.id, internships.companyId))
    .innerJoin(users, eq(users.id, applications.studentId));

export async function studentApplications(actor: Actor) {
  assertRole(actor, "student");
  return summaries().where(eq(applications.studentId, actor.id)).orderBy(desc(applications.createdAt));
}

export async function companyApplications(actor: Actor, filter: { status?: string; internshipId?: string } = {}) {
  const companyId = employerCompany(actor);
  const status = APPLICATION_STATUSES.find((s) => s === filter.status);
  return summaries()
    .where(
      and(
        eq(internships.companyId, companyId),
        status ? eq(applications.status, status) : undefined,
        filter.internshipId ? eq(internships.id, filter.internshipId) : undefined,
      ),
    )
    .orderBy(desc(applications.createdAt));
}

/** The only path to one application: the student who sent it, or a member of the company that received it. */
async function loadApplication(actor: Actor, id: string) {
  assertRole(actor, "student", "employer");
  const scope =
    actor.role === "student" ? eq(applications.studentId, actor.id) : eq(internships.companyId, employerCompany(actor));
  const [row] = await getDb()
    .select({ application: applications, listing: internships, company: companies, student: users })
    .from(applications)
    .innerJoin(internships, eq(internships.id, applications.internshipId))
    .innerJoin(companies, eq(companies.id, internships.companyId))
    .innerJoin(users, eq(users.id, applications.studentId))
    .where(and(eq(applications.id, id), scope));
  if (!row) throw notFound();
  return row;
}

export async function getApplication(actor: Actor, id: string) {
  const { application, listing, company, student } = await loadApplication(actor, id);
  const db = getDb();
  const events = await db
    .select()
    .from(applicationEvents)
    .where(eq(applicationEvents.applicationId, id))
    .orderBy(asc(applicationEvents.createdAt));
  const meetings = await db
    .select()
    .from(interviews)
    .where(eq(interviews.applicationId, id))
    .orderBy(desc(interviews.createdAt));
  const [resume] = await db
    .select({ filename: documents.filename })
    .from(documents)
    .where(eq(documents.id, application.resumeId));
  const base = {
    application,
    listing,
    company,
    events,
    interviews: meetings,
    resumeName: resume?.filename ?? "resume.pdf",
  };
  // Internal notes and the candidate profile are loaded for employers only, never filtered out after the fact.
  if (actor.role === "student") return { ...base, employer: null };
  // Withdrawal ends the company's access to the candidate's current details, not only to the resume.
  const withdrawn = application.status === "withdrawn";
  const [profile] = withdrawn
    ? []
    : await db.select().from(studentProfiles).where(eq(studentProfiles.userId, student.id));
  const notes = await db
    .select({
      id: applicationNotes.id,
      body: applicationNotes.body,
      createdAt: applicationNotes.createdAt,
      author: users.name,
    })
    .from(applicationNotes)
    .leftJoin(users, eq(users.id, applicationNotes.authorId))
    .where(eq(applicationNotes.applicationId, id))
    .orderBy(desc(applicationNotes.createdAt));
  const candidate = withdrawn ? null : { email: student.email, profile };
  return { ...base, employer: { name: student.name, candidate, notes } };
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

/** Compare-and-set on the previous status, so two concurrent reviewers cannot both win. */
async function move(tx: Tx, applicationId: string, from: ApplicationStatus, to: ApplicationStatus) {
  const changed = await tx
    .update(applications)
    .set({ status: to, updatedAt: new Date() })
    .where(and(eq(applications.id, applicationId), eq(applications.status, from)))
    .returning({ id: applications.id });
  if (!changed.length)
    throw new AppError("This application changed while you were viewing it. Reload and try again.", 409);
  await tx.insert(applicationEvents).values({ applicationId, status: to });
}

export async function setApplicationStatus(actor: Actor, id: string, to: ApplicationStatus) {
  assertRole(actor, "employer");
  const { application, listing, company } = await loadApplication(actor, id);
  if (!canTransition(application.status, to))
    throw new AppError(`An application that is ${label(application.status)} cannot be moved to ${label(to)}.`, 409);
  await getDb().transaction(async (tx) => {
    await move(tx, id, application.status, to);
    await notify(tx, [application.studentId], {
      title: `Application ${label(to).toLowerCase()}`,
      body: `${listing.title} at ${company.name}`,
      link: `/student/applications/${id}`,
    });
  });
}

export async function scheduleInterview(
  actor: Actor,
  id: string,
  input: { scheduledAt: string; location: string; details?: string },
) {
  assertRole(actor, "employer");
  const { application, listing, company } = await loadApplication(actor, id);
  if (application.status !== "interview" && !canTransition(application.status, "interview"))
    throw new AppError("An interview cannot be scheduled for this application.", 409);
  const scheduledAt = new Date(`${input.scheduledAt}Z`);
  const location = input.location.trim().slice(0, 300);
  const details = (input.details ?? "").trim().slice(0, 1000);
  const fields: Record<string, string> = {};
  if (Number.isNaN(scheduledAt.getTime()) || scheduledAt < new Date())
    fields.scheduledAt = "Choose a future date and time.";
  if (!location) fields.location = "Add a place or meeting link.";
  if (Object.keys(fields).length) throw new AppError("Please correct the highlighted fields.", 422, fields);
  await getDb().transaction(async (tx) => {
    // Lock the row so a withdrawal or rejection cannot slip in between the check and the insert.
    const [current] = await tx.select().from(applications).where(eq(applications.id, id)).for("update");
    if (current?.status !== application.status)
      throw new AppError("This application changed while you were viewing it. Reload and try again.", 409);
    if (application.status !== "interview") await move(tx, id, application.status, "interview");
    await tx.insert(interviews).values({ applicationId: id, scheduledAt, location, details });
    await notify(tx, [application.studentId], {
      title: "Interview scheduled",
      body: `${listing.title} at ${company.name}`,
      link: `/student/applications/${id}`,
    });
  });
}

export async function addNote(actor: Actor, id: string, body: string) {
  assertRole(actor, "employer");
  await loadApplication(actor, id);
  const text = body.trim();
  if (!text || text.length > 2000)
    throw new AppError("Write a note of up to 2000 characters.", 422, { body: "1 to 2000 characters." });
  await getDb().insert(applicationNotes).values({ applicationId: id, authorId: actor.id, body: text });
}

export async function withdraw(actor: Actor, id: string) {
  assertRole(actor, "student");
  const { application, listing } = await loadApplication(actor, id);
  if (!canWithdraw(application.status)) throw new AppError("This application can no longer be withdrawn.", 409);
  await getDb().transaction(async (tx) => {
    await move(tx, id, application.status, "withdrawn");
    await notifyCompany(tx, listing.companyId, {
      title: "Application withdrawn",
      body: `${actor.name} withdrew from ${listing.title}`,
      link: `/employer/applications/${id}`,
    });
  });
}

/** Deadline reminders are generated when the student opens the dashboard, once per saved listing. */
export async function ensureDeadlineReminders(actor: Actor) {
  assertRole(actor, "student");
  const db = getDb();
  const due = await db
    .select({ id: internships.id, title: internships.title, deadline: internships.deadline })
    .from(savedInternships)
    .innerJoin(internships, eq(internships.id, savedInternships.internshipId))
    .where(
      and(
        eq(savedInternships.userId, actor.id),
        eq(internships.status, "published"),
        sql`${internships.deadline} between current_date and current_date + 3`,
        sql`not exists (select 1 from ${applications} where ${applications.internshipId} = ${internships.id} and ${applications.studentId} = ${actor.id})`,
        sql`not exists (select 1 from ${notifications} where ${notifications.userId} = ${actor.id} and ${notifications.title} = 'Deadline approaching' and ${notifications.link} = '/internships/' || ${internships.id})`,
      ),
    );
  for (const d of due)
    await notify(db, [actor.id], {
      title: "Deadline approaching",
      body: `${d.title} closes on ${d.deadline}`,
      link: `/internships/${d.id}`,
    });
}

/**
 * Employer metrics for applications received in the last `days` days (all time when omitted).
 * "Reached shortlist" counts applications that were ever shortlisted, interviewed or accepted.
 */
export async function employerAnalytics(actor: Actor, days?: number) {
  const companyId = employerCompany(actor);
  const db = getDb();
  const scope = and(
    eq(internships.companyId, companyId),
    days ? gte(applications.createdAt, new Date(Date.now() - days * 86_400_000)) : undefined,
  );
  const byStatus = await db
    .select({ status: applications.status, n: count() })
    .from(applications)
    .innerJoin(internships, eq(internships.id, applications.internshipId))
    .where(scope)
    .groupBy(applications.status);
  const reached = sql`exists (select 1 from ${applicationEvents} where ${applicationEvents.applicationId} = ${applications.id} and ${inArray(applicationEvents.status, ["shortlisted", "interview", "accepted"])})`;
  const perListing = await db
    .select({
      id: internships.id,
      title: internships.title,
      status: internships.status,
      deadline: internships.deadline,
      views: internships.views,
      applications: count(applications.id),
      shortlisted: sql<number>`count(${applications.id}) filter (where ${reached})`.mapWith(Number),
    })
    .from(internships)
    .leftJoin(
      applications,
      and(
        eq(applications.internshipId, internships.id),
        days ? gte(applications.createdAt, new Date(Date.now() - days * 86_400_000)) : undefined,
      ),
    )
    .where(eq(internships.companyId, companyId))
    .groupBy(internships.id)
    .orderBy(desc(count(applications.id)));
  const counts = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<ApplicationStatus, number>;
  for (const row of byStatus) counts[row.status] = row.n;
  const total = byStatus.reduce((sum, r) => sum + r.n, 0);
  const shortlisted = perListing.reduce((sum, r) => sum + r.shortlisted, 0);
  return { counts, total, shortlisted, perListing };
}
