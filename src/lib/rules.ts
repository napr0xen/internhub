/** Pure business rules. No database or framework imports. */
export type Role = "student" | "employer" | "admin";

export const APPLICATION_STATUSES = [
  "submitted",
  "under_review",
  "shortlisted",
  "interview",
  "accepted",
  "rejected",
  "withdrawn",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Moves an employer may make. `withdrawn` is reachable only by the student (see canWithdraw). */
export const EMPLOYER_TRANSITIONS: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  submitted: ["under_review", "shortlisted", "interview", "rejected"],
  under_review: ["shortlisted", "interview", "rejected"],
  shortlisted: ["interview", "accepted", "rejected"],
  interview: ["accepted", "rejected"],
  accepted: [],
  rejected: [],
  withdrawn: [],
};
export const canTransition = (from: ApplicationStatus, to: ApplicationStatus) =>
  EMPLOYER_TRANSITIONS[from].includes(to);
export const canWithdraw = (status: ApplicationStatus) => EMPLOYER_TRANSITIONS[status].length > 0;

export const LISTING_STATUSES = ["draft", "published", "paused", "closed", "archived"] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];
export const LISTING_TRANSITIONS: Record<ListingStatus, readonly ListingStatus[]> = {
  draft: ["published", "archived"],
  published: ["paused", "closed"],
  paused: ["published", "closed"],
  closed: ["published", "archived"],
  archived: [],
};

export const CATEGORIES = [
  "Software Engineering",
  "Data & Analytics",
  "Design",
  "Product",
  "Marketing",
  "Sales",
  "Finance",
  "Operations",
  "Human Resources",
  "Research",
  "Other",
] as const;
export const ARRANGEMENTS = ["remote", "hybrid", "onsite"] as const;
export const EMPLOYMENT_TYPES = ["full_time", "part_time"] as const;
export const CURRENCIES = ["USD", "EUR", "GBP", "INR", "CAD", "AUD"] as const;

const LABELS: Record<string, string> = {
  onsite: "On-site",
  full_time: "Full-time",
  part_time: "Part-time",
  under_review: "Under review",
};
export const label = (value: string) => LABELS[value] ?? value.charAt(0).toUpperCase() + value.slice(1);

/** UTC calendar date `offset` days from now, as YYYY-MM-DD. */
export const today = (offset = 0) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

export function isOpen(listing: { status: string; removed: boolean; deadline: string | null }, companyStatus: string) {
  return (
    listing.status === "published" &&
    !listing.removed &&
    companyStatus === "active" &&
    (listing.deadline === null || listing.deadline >= today())
  );
}

export const FILE_LIMITS = { resume: 4 * 1024 * 1024, photo: 1024 * 1024, logo: 1024 * 1024 } as const;
export type DocumentKind = keyof typeof FILE_LIMITS;

/** Identify a file by its leading bytes; the browser-supplied content type is never trusted. */
export function sniffMime(bytes: Uint8Array): string | null {
  const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}
export const allowedMime = (kind: DocumentKind, mime: string | null) =>
  kind === "resume" ? mime === "application/pdf" : mime !== null && mime.startsWith("image/");

export const safeFilename = (name: string) =>
  name
    .split(/[\\/]/)
    .pop()!
    .replace(/[^\w.\- ]+/g, "_")
    .replace(/^\.+/, "")
    .slice(-100) || "file";

export function profileCompletion(p: {
  university: string;
  degree: string;
  major: string;
  graduationYear: number | null;
  location: string;
  skills: string[];
  bio: string;
  resumeId: string | null;
}) {
  const parts: [string, boolean][] = [
    ["University", !!p.university],
    ["Degree", !!p.degree],
    ["Field of study", !!p.major],
    ["Graduation year", !!p.graduationYear],
    ["Location", !!p.location],
    ["Skills", p.skills.length > 0],
    ["Biography", !!p.bio],
    ["Resume", !!p.resumeId],
  ];
  const missing = parts.filter(([, done]) => !done).map(([name]) => name);
  return { percent: Math.round(((parts.length - missing.length) / parts.length) * 100), missing };
}
