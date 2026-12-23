import type { Metadata } from "next";
import Link from "next/link";
import { Instrument_Sans } from "next/font/google";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { getActor, home } from "@/lib/session";
import { unreadCount } from "@/lib/services/notifications";
import { logoutAction } from "./actions";
import { Nav } from "@/components/nav";
import "./globals.css";

// Downloaded at build time and served from this origin.
const font = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });

export const metadata: Metadata = {
  title: { default: "InternHub: internships for emerging talent", template: "%s · InternHub" },
  description: "Discover opportunities. Build connections. Launch your career.",
};

const NAV = {
  guest: [
    ["/internships", "Find internships"],
    ["/register?role=employer", "For employers"],
  ],
  student: [
    ["/student", "Dashboard"],
    ["/internships", "Find internships"],
    ["/student/applications", "Applications"],
    ["/student/saved", "Saved"],
    ["/student/profile", "Profile"],
  ],
  employer: [
    ["/employer", "Dashboard"],
    ["/employer/listings", "Listings"],
    ["/employer/applications", "Applications"],
    ["/employer/analytics", "Analytics"],
    ["/employer/company", "Company"],
  ],
  admin: [
    ["/admin", "Overview"],
    ["/admin/users", "Users"],
    ["/admin/companies", "Companies"],
    ["/admin/listings", "Listings"],
    ["/admin/reports", "Reports"],
    ["/admin/audit", "Audit log"],
  ],
} as const;

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection(); // the CSP nonce requires every page to render per request
  const actor = await getActor();
  const unread = actor ? await unreadCount(actor) : 0;
  const links = NAV[actor?.role ?? "guest"];
  return (
    <html lang="en" className={font.variable}>
      <body className="flex min-h-screen flex-col antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-2">
          Skip to content
        </a>
        <header className="border-b border-line bg-white">
          <div className="wrap flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
            <Link
              href={actor ? home(actor.role) : "/"}
              className="flex items-center gap-2 text-lg font-semibold tracking-tight"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt="" width={28} height={28} />
              InternHub
            </Link>
            <Nav links={links}>
              {actor ? (
                <>
                  <Link href="/notifications" className="py-2 hover:text-brand">
                    Notifications
                    {unread > 0 && (
                      <span className="ml-1 rounded-full bg-accent px-1.5 text-xs text-white">{unread}</span>
                    )}
                  </Link>
                  <Link href="/settings" className="py-2 hover:text-brand">
                    Settings
                  </Link>
                  <form action={logoutAction}>
                    <button className="btn-quiet">Sign out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="py-2 hover:text-brand">
                    Sign in
                  </Link>
                  <Link href="/register" className="btn">
                    Create account
                  </Link>
                </>
              )}
            </Nav>
          </div>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="mt-12 border-t border-line bg-white py-8">
          <div className="wrap flex flex-wrap justify-between gap-4 text-sm text-muted">
            <p>InternHub · Discover opportunities. Build connections. Launch your career.</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-4">
              <Link href="/internships">Internships</Link>
              <Link href="/register?role=student">For students</Link>
              <Link href="/register?role=employer">For employers</Link>
              <Link href="/privacy">Privacy</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
