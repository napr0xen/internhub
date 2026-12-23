// Demonstration data for local development only. Every company is marked "(Demo)" and uses @example.test addresses.
import { closeDb, getDb, schema } from "../src/lib/db/index.ts";
import { actorFromToken, createAdmin, register } from "../src/lib/services/accounts.ts";
import { createListing, setListingStatus } from "../src/lib/services/internships.ts";

export const DEMO_PASSWORD = "demo-password-123";

const host = new URL(process.env.DATABASE_URL!).hostname;
if (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1"].includes(host)) {
  console.error("Refusing to seed: demo accounts have a public password and belong only in a local database.");
  process.exit(1);
}
if ((await getDb().select().from(schema.users).limit(1)).length) {
  console.log("Database already has users; nothing seeded.");
  await closeDb();
  process.exit(0);
}

const deadline = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const COMPANIES = [
  {
    email: "employer@example.test",
    companyName: "Northwind Labs (Demo)",
    industry: "Software",
    location: "Berlin, Germany",
    listings: [
      [
        "Frontend Engineering Intern",
        "Software Engineering",
        "Berlin, Germany",
        "hybrid",
        24,
        1800,
        "EUR",
        "React, TypeScript, CSS",
        30,
      ],
      ["Data Analyst Intern", "Data & Analytics", "Remote", "remote", 12, 1500, "EUR", "SQL, Python", 3],
    ],
  },
  {
    email: "studio@example.test",
    companyName: "Fieldstone Studio (Demo)",
    industry: "Design",
    location: "Bengaluru, India",
    listings: [
      ["Product Design Intern", "Design", "Bengaluru, India", "onsite", 16, 30000, "INR", "Figma, User research", 21],
      ["Marketing Intern", "Marketing", "Remote", "remote", 8, 0, "USD", "Writing, SEO", 45],
    ],
  },
] as const;

for (const company of COMPANIES) {
  const session = await register({
    role: "employer",
    name: "Demo Recruiter",
    email: company.email,
    password: DEMO_PASSWORD,
    companyName: company.companyName,
    industry: company.industry,
    location: company.location,
    description: "A fictional company used to demonstrate InternHub in local development.",
  });
  const actor = (await actorFromToken(session.token))!;
  for (const [title, category, location, arrangement, weeks, pay, currency, skills, days] of company.listings) {
    const id = await createListing(actor, {
      title,
      category,
      location,
      arrangement,
      durationWeeks: weeks,
      monthlyPay: pay,
      currency,
      skills,
      deadline: deadline(days),
      description: `Demonstration listing. Join the team as a ${title.toLowerCase()} and ship real work alongside a mentor.`,
      responsibilities: "Contribute to a scoped project.\nShare progress weekly.",
      qualifications: "Currently enrolled in a university programme.",
    });
    await setListingStatus(actor, id, "published");
  }
}
await register({
  role: "student",
  name: "Demo Student",
  email: "student@example.test",
  password: DEMO_PASSWORD,
  university: "Example University",
  degree: "BSc",
  major: "Computer Science",
  graduationYear: 2027,
  location: "Berlin",
  skills: "React, SQL",
});
await createAdmin({ name: "Demo Administrator", email: "admin@example.test", password: DEMO_PASSWORD });
await closeDb();
console.log("Demo data created. Accounts and password are listed in scripts/seed.ts.");
