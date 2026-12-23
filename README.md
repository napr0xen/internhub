# InternHub

**Discover opportunities. Build connections. Launch your career.**

InternHub is an internship marketplace and recruitment management application. Students find and apply for internships, companies run their recruitment pipeline, and administrators moderate the platform. It is an independent project and is not affiliated with any other job platform.

## Demo

**[▶ Try the demo](https://napr0xen.github.io/internhub/)** — a static copy of the pages with fictional data. Switch between guest, student, employer and admin at the top; forms do nothing.

![Tour of InternHub: landing page, internship search, student dashboard, employer dashboard](docs/demo/tour.gif)

Captured locally with the seeded demo data. Full-size screenshots: [landing](docs/demo/landing.png) · [internship search](docs/demo/internships.png) · [student dashboard](docs/demo/student-dashboard.png) · [employer dashboard](docs/demo/employer-dashboard.png)

To run it, follow [Getting started](#getting-started).

## Features

**Public:** landing page with live counts; internship search by keyword (title, company, description, skills, location) with filters for location, category, work arrangement, schedule, duration, pay, posting date and deadline; sorting and pagination; internship and company pages.

**Students:** registration and profile with completion indicator; PDF resume and photo upload; saved internships with deadline reminders; recommendations that name the matching skills; applications with cover letter and screening answers; status history, interviews and withdrawal.

**Employers:** company profile and logo; listings that can be drafted, published, paused, closed, archived and duplicated; candidate review with secure resume download; private notes; interview scheduling; analytics.

**Administrators:** platform overview and six-month trends; user search and suspension; company disabling; listing removal; report handling; audit log.

**Everyone:** in-app notifications, password change and reset, account deletion (students and employers).

## Technology

Next.js 16 (App Router, Server Actions), React 19, TypeScript, PostgreSQL 17, Drizzle ORM, Zod, Tailwind CSS 4, Vitest and Playwright. Password hashing and tokens use Node's built-in `crypto`.

## Architecture

A single modular application:

```
src/app          pages, server actions, file and health routes
src/components   shared interface components
src/lib/services business logic; every function authorizes the caller itself
src/lib          rules (pure), validation, database schema, sessions, mail
drizzle          SQL migrations
scripts          migrate, seed, create-admin
tests            unit, integration (real database) and browser tests
```

Pages and server actions are thin. They load the signed-in user from the session cookie and pass it to a service, which checks the role and ownership. Changes go through Server Actions; the only HTTP endpoints are `GET /files/:id` (authorized downloads) and `GET /api/health`. There is no separate public REST API.

### Application lifecycle

| From                          | Employer may move to                           |
| ----------------------------- | ---------------------------------------------- |
| Submitted                     | Under review, Shortlisted, Interview, Rejected |
| Under review                  | Shortlisted, Interview, Rejected               |
| Shortlisted                   | Interview, Accepted, Rejected                  |
| Interview                     | Accepted, Rejected                             |
| Accepted, Rejected, Withdrawn | nothing (final)                                |

A student may withdraw any application that is not final, and cannot re-apply to the same internship. Listings move Draft → Published ⇄ Paused → Closed → Archived; a listing is public only while published, within its deadline (UTC), not removed by moderators, and owned by an active company.

## Getting started

Prerequisites: Node.js 22.18 or newer and Docker (or your own PostgreSQL 15+). The production build downloads the Instrument Sans font from Google Fonts once and then serves it itself.

```bash
npm ci
```

```bash
cp .env.example .env
```

```bash
npm run db:up
```

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
npm run dev
```

Open http://localhost:3000.

### Demo data

`npm run db:seed` fills an empty **local** database with two companies marked "(Demo)", four listings and these accounts: `student@example.test`, `employer@example.test`, `studio@example.test`, `admin@example.test`. The shared password is in [`scripts/seed.ts`](scripts/seed.ts). The script refuses to run against a non-local database or with `NODE_ENV=production`.

### Administrators

There is no public administrator registration. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (10+ characters) and optionally `ADMIN_NAME` in the server environment, then run:

```bash
npm run admin:create
```

Remove the password from the environment afterwards.

## Configuration

| Variable                                      | Required           | Purpose                                                         |
| --------------------------------------------- | ------------------ | --------------------------------------------------------------- |
| `DATABASE_URL`                                | yes                | PostgreSQL connection string                                    |
| `APP_URL`                                     | yes in production  | Base URL used in password reset links                           |
| `RESEND_API_KEY`, `MAIL_FROM`                 | no                 | Sends password reset email through [Resend](https://resend.com) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | for `admin:create` | First administrator                                             |
| `REGISTER_LIMIT`                              | no                 | Sign-ups allowed per client address per hour (default 10)       |

Without the mail variables, development prints reset links to the server log, and production tells users that email reset is not set up. Resend delivery has not been exercised against the live service.

## Database

The schema is in `src/lib/db/schema.ts`. After changing it, create a migration with `npm run db:generate`, review the SQL, then apply it with `npm run db:migrate`.

## Testing

The tests need the Docker database from `npm run db:up`. Each run creates a new database (`internhub_test_*` or `internhub_e2e_*`) and leaves existing ones alone; `docker compose down -v` clears them all, together with your local development data.

```bash
npx playwright install chromium
```

```bash
npm test
```

```bash
npm run build && npm run test:e2e
```

```bash
npm run lint && npm run typecheck && npm run format:check
```

`npm test` covers business rules, validation, authorization, the application lifecycle, document access and administration against a real database. `npm run test:e2e` drives the production build in Chromium through the student, employer and administrator workflows, access-control checks and a phone-sized layout.

## Production and deployment

```bash
npm ci && npm run build
```

```bash
npm run db:migrate && npm start
```

Any host that runs Node.js with a PostgreSQL database works. On Vercel: add a PostgreSQL database from the Marketplace (use its pooled connection string), set `DATABASE_URL` and `APP_URL`, run `npm run db:migrate` against that database, deploy, then create the administrator. Uploads are capped at 4 MB to fit common request limits. Serve the site over HTTPS; session cookies are marked `Secure` in production. `GET /api/health` returns 200 when the database is reachable.

**The full application has not been deployed; the demo link above is a static copy.**

## Security

- Passwords: salted scrypt. Sessions: random tokens stored only as hashes, `HttpOnly`, `SameSite=Lax`, seven-day expiry, revoked on suspension, password change and reset.
- Authorization is enforced in the service layer. Other people's records answer "not found".
- Resumes are readable only by their owner and by the company that received the application, until it is withdrawn, which also hides the candidate's profile and email from that company. Administrators cannot open them.
- Uploads are limited in size and identified by their leading bytes. This is not malware scanning.
- Nonce-based Content Security Policy, frame denial, `nosniff`, HSTS. Server Actions reject cross-origin requests.
- Database-backed rate limits on sign-in, sign-up, password reset and abuse-prone actions. Per-address limits use the last `X-Forwarded-For` entry, so run behind one proxy that sets or appends it; with more proxies in front, adjust `clientIp`.
- Administrator actions are written to an audit log.

## Known limitations

- No email address verification, and no notification email apart from password reset. As a result, sign-up tells a visitor when an email is already registered (rate limited).
- One user per company registration. The data model allows several members, but there is no invitation flow.
- Files are stored in PostgreSQL. Move them to object storage if volume grows.
- Keyword search is computed per query; add a full-text index before the catalogue reaches thousands of listings.
- Interview times are entered and shown in UTC, and there are no calendar invitations.
- The interface is English only.
- `npm audit` reports moderate advisories in the development-only migration generator (`drizzle-kit` → `esbuild`).
