import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();

export const roleEnum = pgEnum("role", ["student", "employer", "admin"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended"]);
export const companyStatusEnum = pgEnum("company_status", ["active", "disabled"]);
export const listingStatusEnum = pgEnum("listing_status", ["draft", "published", "paused", "closed", "archived"]);
export const appStatusEnum = pgEnum("application_status", [
  "submitted",
  "under_review",
  "shortlisted",
  "interview",
  "accepted",
  "rejected",
  "withdrawn",
]);
export const arrangementEnum = pgEnum("arrangement", ["remote", "hybrid", "onsite"]);
export const employmentEnum = pgEnum("employment_type", ["full_time", "part_time"]);
export const docKindEnum = pgEnum("document_kind", ["resume", "photo", "logo"]);

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  role: roleEnum("role").notNull(),
  status: userStatusEnum("status").notNull().default("active"),
  createdAt: at("created_at"),
});

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResets = pgTable("password_resets", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

// shortcut: files live in Postgres so every read is authorized in one place; move to object storage when volume grows.
export const documents = pgTable(
  "documents",
  {
    id: id(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: docKindEnum("kind").notNull(),
    filename: text("filename").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    createdAt: at("created_at"),
  },
  (t) => [index("documents_owner_idx").on(t.ownerId)],
);

export const studentProfiles = pgTable("student_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  university: text("university").notNull().default(""),
  degree: text("degree").notNull().default(""),
  major: text("major").notNull().default(""),
  graduationYear: integer("graduation_year"),
  location: text("location").notNull().default(""),
  skills: text("skills")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  bio: text("bio").notNull().default(""),
  resumeId: uuid("resume_id").references(() => documents.id, { onDelete: "set null" }),
  photoId: uuid("photo_id").references(() => documents.id, { onDelete: "set null" }),
});

export const companies = pgTable("companies", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  industry: text("industry").notNull().default(""),
  website: text("website").notNull().default(""),
  location: text("location").notNull().default(""),
  description: text("description").notNull().default(""),
  contactEmail: text("contact_email").notNull().default(""),
  logoId: uuid("logo_id").references(() => documents.id, { onDelete: "set null" }),
  status: companyStatusEnum("status").notNull().default("active"),
  createdAt: at("created_at"),
});

export const companyMembers = pgTable(
  "company_members",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    createdAt: at("created_at"),
  },
  (t) => [index("company_members_company_idx").on(t.companyId)],
);

export const internships = pgTable(
  "internships",
  {
    id: id(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    category: text("category").notNull(),
    location: text("location").notNull(),
    arrangement: arrangementEnum("arrangement").notNull(),
    employmentType: employmentEnum("employment_type").notNull().default("full_time"),
    durationWeeks: integer("duration_weeks").notNull(),
    monthlyPay: integer("monthly_pay"),
    currency: text("currency").notNull().default("USD"),
    startDate: date("start_date"),
    deadline: date("deadline"),
    openings: integer("openings"),
    description: text("description").notNull().default(""),
    responsibilities: text("responsibilities").notNull().default(""),
    qualifications: text("qualifications").notNull().default(""),
    instructions: text("instructions").notNull().default(""),
    skills: text("skills")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    questions: text("questions")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    status: listingStatusEnum("status").notNull().default("draft"),
    removed: boolean("removed").notNull().default(false),
    views: integer("views").notNull().default(0),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: at("created_at"),
    updatedAt: at("updated_at"),
  },
  (t) => [
    index("internships_company_idx").on(t.companyId),
    index("internships_public_idx").on(t.status, t.publishedAt),
    check("internships_duration_check", sql`${t.durationWeeks} between 1 and 104`),
    check("internships_pay_check", sql`${t.monthlyPay} is null or ${t.monthlyPay} >= 0`),
  ],
);

export const savedInternships = pgTable(
  "saved_internships",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    internshipId: uuid("internship_id")
      .notNull()
      .references(() => internships.id, { onDelete: "cascade" }),
    createdAt: at("created_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.internshipId] })],
);

export const applications = pgTable(
  "applications",
  {
    id: id(),
    internshipId: uuid("internship_id")
      .notNull()
      .references(() => internships.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: appStatusEnum("status").notNull().default("submitted"),
    coverLetter: text("cover_letter").notNull().default(""),
    resumeId: uuid("resume_id")
      .notNull()
      .references(() => documents.id),
    answers: jsonb("answers").$type<{ question: string; answer: string }[]>().notNull(),
    createdAt: at("created_at"),
    updatedAt: at("updated_at"),
  },
  (t) => [
    uniqueIndex("applications_once_idx").on(t.internshipId, t.studentId),
    index("applications_student_idx").on(t.studentId),
  ],
);

const applicationRef = () =>
  uuid("application_id")
    .notNull()
    .references(() => applications.id, { onDelete: "cascade" });

export const applicationEvents = pgTable(
  "application_events",
  { id: id(), applicationId: applicationRef(), status: appStatusEnum("status").notNull(), createdAt: at("created_at") },
  (t) => [index("application_events_idx").on(t.applicationId)],
);

export const applicationNotes = pgTable(
  "application_notes",
  {
    id: id(),
    applicationId: applicationRef(),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: at("created_at"),
  },
  (t) => [index("application_notes_idx").on(t.applicationId)],
);

export const interviews = pgTable(
  "interviews",
  {
    id: id(),
    applicationId: applicationRef(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    location: text("location").notNull(),
    details: text("details").notNull().default(""),
    createdAt: at("created_at"),
  },
  (t) => [index("interviews_application_idx").on(t.applicationId)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    link: text("link").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: at("created_at"),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

export const reports = pgTable(
  "reports",
  {
    id: id(),
    internshipId: uuid("internship_id")
      .notNull()
      .references(() => internships.id, { onDelete: "cascade" }),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    resolved: boolean("resolved").notNull().default(false),
    createdAt: at("created_at"),
  },
  (t) => [uniqueIndex("reports_once_idx").on(t.internshipId, t.reporterId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    detail: text("detail").notNull().default(""),
    createdAt: at("created_at"),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt)],
);
