import type { Metadata } from "next";
import { Page } from "@/components/ui";

export const metadata: Metadata = { title: "Privacy" };

const SECTIONS = [
  [
    "What we store",
    "Your account details, the profile or company information you enter, files you upload, applications and their history, and notifications. Passwords are stored only as salted scrypt hashes.",
  ],
  [
    "Who can see it",
    "Your resume, photo and profile are visible to a company only after you apply to one of its internships, together with your email address. Withdrawing an application removes its access to your resume. Company profiles and published listings are public. Administrators can see account details to moderate the platform, but cannot open student files.",
  ],
  ["Cookies", "One essential cookie keeps you signed in. There are no advertising or tracking cookies."],
  [
    "Your choices",
    "You can edit your profile, replace or remove your files, and delete your account in Settings. Deleting a student account also deletes its applications and files.",
  ],
] as const;

export default function Privacy() {
  return (
    <Page title="Privacy notice" narrow>
      <div className="card space-y-5">
        {SECTIONS.map(([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p className="mt-2 text-sm leading-6">{body}</p>
          </section>
        ))}
      </div>
    </Page>
  );
}
