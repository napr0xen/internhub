import { z } from "zod";
import { AppError } from "./errors.ts";
import { ARRANGEMENTS, CATEGORIES, CURRENCIES, EMPLOYMENT_TYPES, today } from "./rules.ts";

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`).default("");
const required = (max: number) => z.string().trim().min(1, "This field is required.").max(max);
const optionalInt = (min: number, max: number) =>
  z
    .union([z.literal(""), z.coerce.number().int("Use a whole number.").min(min).max(max)])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v));
const optionalDate = z
  .union([z.literal(""), z.iso.date("Enter a valid date.")])
  .optional()
  .transform((v) => v || null);
const list = (maxItems: number, maxLength: number, separator: RegExp) =>
  z
    .string()
    .default("")
    .transform((v) => [
      ...new Set(
        v
          .split(separator)
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ])
    .refine((v) => v.length <= maxItems, `Add at most ${maxItems}.`)
    .refine((v) => v.every((s) => s.length <= maxLength), `Each entry must be under ${maxLength} characters.`);
const website = z
  .union([z.literal(""), z.url({ protocol: /^https?$/, error: "Enter a full URL starting with http:// or https://" })])
  .default("");

export const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(200));
export const password = z.string().min(10, "Use at least 10 characters.").max(128);

export const studentProfile = z.object({
  name: required(100),
  university: text(150),
  degree: text(100),
  major: text(100),
  graduationYear: optionalInt(1990, 2100),
  location: text(100),
  skills: list(30, 40, /[,\n]/),
  bio: text(2000),
});

export const companyProfile = z.object({
  name: required(120),
  industry: text(80),
  website,
  location: text(100),
  description: text(4000),
  contactEmail: z.union([z.literal(""), email]).default(""),
});

export const registration = z.discriminatedUnion("role", [
  // "admin" is deliberately not a member: administrators are created only by scripts/create-admin.ts.
  z.object({
    role: z.literal("student"),
    name: required(100),
    email,
    password,
    ...studentProfile.omit({ name: true }).shape,
  }),
  z.object({
    role: z.literal("employer"),
    name: required(100),
    email,
    password,
    companyName: required(120),
    ...companyProfile.omit({ name: true, contactEmail: true }).shape,
  }),
]);

export const internship = z.object({
  title: required(140),
  category: z.enum(CATEGORIES, "Choose a category."),
  location: required(100),
  arrangement: z.enum(ARRANGEMENTS, "Choose a work arrangement."),
  employmentType: z.enum(EMPLOYMENT_TYPES).default("full_time"),
  durationWeeks: z.coerce.number("Enter the duration in weeks.").int().min(1, "At least 1 week.").max(104),
  monthlyPay: optionalInt(0, 1_000_000),
  currency: z.enum(CURRENCIES).default("USD"),
  startDate: optionalDate,
  deadline: optionalDate,
  openings: optionalInt(1, 1000),
  description: text(6000),
  responsibilities: text(4000),
  qualifications: text(4000),
  instructions: text(2000),
  skills: list(20, 40, /[,\n]/),
  questions: list(5, 300, /\n/),
});
export type InternshipInput = z.infer<typeof internship>;

/** What a listing needs before students may see it. */
export function assertPublishable(l: { description: string; deadline: string | null }) {
  const fields: Record<string, string> = {};
  if (l.description.length < 50) fields.description = "Write at least 50 characters before publishing.";
  if (!l.deadline) fields.deadline = "Set an application deadline before publishing.";
  else if (l.deadline < today()) fields.deadline = "The deadline is in the past.";
  if (Object.keys(fields).length) throw new AppError("This listing is not ready to publish.", 422, fields);
}

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[String(issue.path[0] ?? "form")] ??= issue.message;
  throw new AppError("Please correct the highlighted fields.", 422, fields);
}
