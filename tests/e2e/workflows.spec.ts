import { expect, test, type Browser, type Page } from "@playwright/test";

const PASSWORD = "e2e-test-password";
const TITLE = "Backend Engineering Intern";
const PDF = { name: "resume.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 e2e resume") };

// The three roles share one story, so these run in order.
test.describe.configure({ mode: "serial" });

let student: Page, employer: Page, admin: Page;
let listingUrl = "";
let applicationUrl = "";
let resumeUrl = "";
const problems: string[] = [];

async function newPage(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  // Uncaught errors and CSP violations must not happen on any page.
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.text().includes("Content Security Policy") && problems.push(m.text()));
  page.on("dialog", (d) => d.accept());
  return page;
}
const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const tomorrow = new Date(Date.now() + 86_400_000 * 14).toISOString().slice(0, 10);

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await click(page, "Sign in");
}

test.beforeAll(async ({ browser }) => {
  [student, employer, admin] = [await newPage(browser), await newPage(browser), await newPage(browser)];
});
test.afterAll(() => expect(problems).toEqual([]));

test("employer registers, completes the company, drafts and publishes", async () => {
  await employer.goto("/");
  await employer.getByRole("link", { name: "I’m hiring interns" }).click();
  await employer.getByLabel("Your name").fill("Erin Recruiter");
  await employer.getByLabel("Work email").fill("erin@orbit.test");
  await employer.getByLabel("Password").fill(PASSWORD);
  await employer.getByLabel("Company name").fill("Orbit Systems");
  await employer.getByRole("checkbox").check();
  await click(employer, "Create account");
  await expect(employer).toHaveURL(/\/employer\/company\?welcome=1/);

  await employer.getByLabel("Description").fill("We build scheduling software.");
  await employer.getByLabel("Logo").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await click(employer, "Save company");
  await expect(employer.getByRole("status").filter({ hasText: "Company profile saved" })).toBeVisible();

  await employer.goto("/employer/listings/new");
  await employer.getByLabel("Title").fill(TITLE);
  await employer.getByLabel("Location").fill("Dublin");
  await employer.getByLabel("Description").fill("Build and test APIs with a mentor over a twelve week placement.");
  await employer.getByLabel("Skills").fill("Node.js, PostgreSQL");
  await employer.getByLabel("Screening questions").fill("Why do you want this role?");
  await click(employer, "Save draft");
  await expect(employer).toHaveURL(/created=1/);
  const id = employer.url().match(/listings\/([\w-]+)/)![1];
  listingUrl = `/internships/${id}`;

  // Publishing without a deadline is refused with a reason; drafts are invisible to the public.
  await click(employer, "Publish");
  await expect(employer.getByRole("alert").filter({ hasText: "not ready" })).toBeVisible();
  expect((await student.request.get(listingUrl)).status()).toBe(404);

  await employer.getByLabel("Application deadline").fill(tomorrow);
  await click(employer, "Save changes");
  await expect(employer.getByRole("status").filter({ hasText: "Listing saved" })).toBeVisible();
  await click(employer, "Publish");
  await expect(employer.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("student registers, searches, saves and applies with a resume", async () => {
  await student.goto("/register?role=student");
  await student.getByLabel("Full name").fill("Sam Student");
  await student.getByLabel("Email").fill("sam@uni.test");
  await student.getByLabel("Password").fill(PASSWORD);
  await student.getByLabel("University").fill("Trinity College");
  await student.getByRole("checkbox").check();
  await click(student, "Create account");
  await expect(student).toHaveURL(/\/student\/profile\?welcome=1/);

  await student.getByLabel("Skills").fill("Node.js, Testing");
  await student.getByLabel("Professional biography").fill("Second year student who likes APIs.");
  await click(student, "Save profile");
  await expect(student.getByRole("status").filter({ hasText: "Profile saved" })).toBeVisible();

  await student.goto("/internships");
  await student.getByLabel("Keyword").fill("nonexistent-role");
  await click(student, "Apply filters");
  await expect(student.getByText("No internships match these filters")).toBeVisible();
  await student.getByLabel("Keyword").fill("backend");
  await click(student, "Apply filters");
  await student.getByRole("link", { name: TITLE }).click();
  await expect(student.getByRole("heading", { level: 1 })).toHaveText(TITLE);

  await click(student, "Save");
  await expect(student.getByRole("button", { name: "Remove from saved" })).toBeVisible();

  await student.getByLabel("Resume").setInputFiles({ ...PDF, buffer: Buffer.from("not a pdf") });
  await student.getByLabel("Why do you want this role?").fill("I want to learn from your team.");
  await click(student, "Submit application");
  await expect(student.getByRole("alert").filter({ hasText: "PDF" })).toBeVisible();
  // Failed submissions keep what was typed.
  await expect(student.getByLabel("Why do you want this role?")).toHaveValue("I want to learn from your team.");

  await student.getByLabel("Resume").setInputFiles(PDF);
  await click(student, "Submit application");
  await expect(student).toHaveURL(/submitted=1/);
  applicationUrl = new URL(student.url()).pathname;
  resumeUrl = (await student.getByRole("link", { name: /Download/ }).getAttribute("href"))!;
});

test("the application persists across sign out and sign in", async () => {
  await click(student, "Sign out");
  await expect(student.getByRole("link", { name: "Sign in" })).toBeVisible();
  expect((await student.request.get(resumeUrl)).status()).toBe(404);
  await signIn(student, "sam@uni.test");
  await expect(student).toHaveURL(/\/student$/);
  await expect(student.getByRole("link", { name: TITLE }).first()).toBeVisible();
  await student.goto("/student/applications");
  await expect(student.getByRole("row").filter({ hasText: TITLE })).toContainText("Submitted");
  await student.goto("/student/saved");
  await expect(student.getByRole("link", { name: TITLE })).toBeVisible();
});

test("employer reviews, shortlists, interviews; student is notified", async () => {
  await employer.goto("/notifications");
  await employer.getByRole("button", { name: "View" }).first().click();
  await expect(employer.getByRole("heading", { level: 1 })).toHaveText("Sam Student");
  expect((await employer.request.get(resumeUrl)).status()).toBe(200);
  await employer.getByLabel("Note", { exact: true }).fill("private-note-marker");
  await click(employer, "Add note");
  await expect(employer.getByText("private-note-marker")).toBeVisible();

  await employer.getByLabel("New status").selectOption("shortlisted");
  await click(employer, "Update status");
  await expect(employer.getByRole("status").filter({ hasText: "shortlisted" })).toBeVisible();
  await employer.getByLabel("Date and time (UTC)").fill(`${tomorrow}T10:00`);
  await employer.getByLabel("Place or meeting link").fill("Video call");
  await click(employer, "Save interview");
  await expect(employer.getByRole("status").filter({ hasText: "Interview saved" })).toBeVisible();

  await employer.goto("/employer");
  await expect(employer.getByRole("link", { name: /^Interviews\s*1$/ })).toBeVisible();
  await employer.goto("/employer/analytics?days=30");
  await expect(employer.getByRole("row").filter({ hasText: TITLE })).toContainText("100%");

  await student.goto("/notifications");
  await expect(student.getByText("Interview scheduled")).toBeVisible();
  await click(student, "Mark all as read");
  await expect(student.getByRole("button", { name: "Mark all as read" })).toBeHidden();
  await student.goto(applicationUrl);
  await expect(student.getByText("Video call")).toBeVisible();
  // The drawn route marks the current stop.
  await expect(student.getByRole("list", { name: "Application progress" }).locator('[aria-current="step"]')).toHaveText(
    "Interview",
  );
  await expect(student.getByText("private-note-marker")).toHaveCount(0);
});

test("other users cannot reach private pages or files", async ({ browser }) => {
  const anonymous = await newPage(browser);
  for (const path of ["/student", "/employer", "/admin", "/admin/users", "/settings", "/notifications"]) {
    await anonymous.goto(path);
    await expect(anonymous, path).toHaveURL(/\/login$/);
  }
  expect((await anonymous.request.get(resumeUrl)).status()).toBe(404);
  expect((await anonymous.request.get("/files/not-an-id")).status()).toBe(404);

  const rival = await newPage(browser);
  await rival.goto("/register?role=employer");
  await rival.getByLabel("Your name").fill("Riley Rival");
  await rival.getByLabel("Work email").fill("riley@rival.test");
  await rival.getByLabel("Password").fill(PASSWORD);
  await rival.getByLabel("Company name").fill("Rival Co");
  await rival.getByRole("checkbox").check();
  await click(rival, "Create account");
  await expect(rival).toHaveURL(/\/employer\/company/);
  const application = applicationUrl.split("/").pop()!;
  const listing = listingUrl.split("/").pop()!;
  for (const path of [`/employer/applications/${application}`, `/employer/listings/${listing}`]) {
    await rival.goto(path);
    await expect(rival.getByRole("heading", { level: 1 }), path).toHaveText("Page not found");
  }
  expect((await rival.request.get(resumeUrl)).status()).toBe(404);

  for (const page of [student, employer]) {
    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin/);
  }
  await student.goto(`/employer/applications/${application}`);
  await expect(student).toHaveURL(/\/student$/);

  // A forged role field must not create an administrator.
  const forger = await newPage(browser);
  await forger.goto("/register?role=student");
  await forger.locator('input[name="role"]').evaluate((el: HTMLInputElement) => (el.value = "admin"));
  await forger.getByLabel("Full name").fill("Mallory");
  await forger.getByLabel("Email").fill("mallory@uni.test");
  await forger.getByLabel("Password").fill(PASSWORD);
  await forger.getByRole("checkbox").check();
  await click(forger, "Create account");
  await expect(forger.getByRole("alert").filter({ hasText: "correct" })).toBeVisible();

  // Without a mail provider the production build says so instead of pretending to send.
  await anonymous.goto("/forgot-password");
  await expect(anonymous.getByText("not set up on this server")).toBeVisible();

  await signIn(anonymous, "nobody@uni.test");
  await expect(anonymous.getByRole("alert").filter({ hasText: "Incorrect email or password" })).toBeVisible();

  const home = await anonymous.request.get("/");
  expect(home.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");
});

test("administrator reviews the platform and moderates a reported listing", async () => {
  await student.goto(listingUrl);
  await student.getByText("Report this listing").click();
  await student.getByLabel("What is wrong?").fill("The description looks misleading to me.");
  await click(student, "Send report");
  await expect(student.getByRole("status").filter({ hasText: "moderator" })).toBeVisible();

  await signIn(admin, "admin@example.test");
  await expect(admin.getByRole("heading", { level: 1 })).toHaveText("Platform overview");
  await expect(admin.getByRole("link", { name: /^Applications|^Open reports\s*1$/ }).first()).toBeVisible();

  await admin.goto("/admin/users");
  await admin.getByLabel("Search users").fill("sam@");
  await click(admin, "Search");
  await expect(admin.getByRole("row").filter({ hasText: "sam@uni.test" })).toBeVisible();
  await expect(admin.getByRole("row").filter({ hasText: "erin@orbit.test" })).toHaveCount(0);

  await admin.goto("/admin/companies");
  await admin.getByRole("link", { name: "Orbit Systems" }).click();
  await expect(admin.getByRole("cell", { name: "erin@orbit.test" })).toBeVisible();

  await admin.goto("/admin/reports");
  await click(admin, "Remove");
  await expect(admin.getByRole("button", { name: "Restore" })).toBeVisible();
  await click(admin, "Mark resolved");
  await expect(admin.getByText("Resolved")).toBeVisible();
  await admin.reload();
  await expect(admin.getByRole("button", { name: "Restore" })).toBeVisible();

  await admin.goto("/admin/audit");
  await expect(admin.getByText("listing.remove")).toBeVisible();
  await expect(admin.getByText("report.resolve")).toBeVisible();

  await student.goto("/internships");
  await expect(student.getByRole("link", { name: TITLE })).toHaveCount(0);

  await admin.goto("/admin/users?q=sam%40");
  await click(admin, "Suspend");
  await expect(admin.getByRole("button", { name: "Reactivate" })).toBeVisible();
  await student.goto("/student");
  await expect(student).toHaveURL(/\/login$/);
});

test("pages fit a phone screen and the menu works", async ({ browser }) => {
  const phone = await (await browser.newContext({ viewport: { width: 375, height: 740 } })).newPage();
  for (const path of ["/", "/internships", "/register", "/login", "/privacy"]) {
    await phone.goto(path);
    const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  await signIn(phone, "erin@orbit.test");
  await expect(phone).toHaveURL(/\/employer$/);
  for (const path of ["/employer", "/employer/listings", "/employer/applications", "/employer/analytics"]) {
    await phone.goto(path);
    const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  await click(phone, "Menu");
  await phone.getByRole("link", { name: "Company", exact: true }).click();
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Company profile");
});
