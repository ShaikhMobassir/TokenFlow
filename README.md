# TokenFlow

TokenFlow is a digital queue management system for campus service departments. Students join a virtual line from their phone, watch their position update in real time, and get notified when they are called — while staff work a queue from a dedicated dashboard and administrators oversee the whole system.

The application is a Next.js 14 (App Router) project backed by Supabase for authentication, Postgres, Realtime and Storage.

---

## Overview

| | |
| --- | --- |
| **Stack** | Next.js 14.2 (App Router, React Server Components, Server Actions), React 18, strict TypeScript, Tailwind CSS 3.4 |
| **Backend** | Supabase (Auth, Postgres, Realtime, Storage) with the `@supabase/ssr` cookie adapter |
| **Email** | Resend (staff "your turn" notifications) |
| **Charts / UI** | Recharts, Lucide icons, shadcn-style UI primitives, Framer Motion |
| **PWA** | `@ducanh2912/next-pwa` (Workbox), installable web app with an offline fallback page |
| **Android** | Capacitor 6 wrapper produced by the CI workflow (debug APK) |

---

## Features by role

### Student

- Browse the department directory and an interactive **2D SVG campus map** colour-coded by current queue length.
- Join a department queue and receive a daily queue number.
- Track the live ticket: people ahead, estimated wait time, queue status and call notifications in real time.
- Move your ticket to the end of the line, or cancel it to release your position.
- Submit anonymous feedback for a department and read staff replies in the message inbox.
- Manage the profile (name, year, branch) and upload an avatar image.

### Staff

- Register with an official `@viva-technology.org` address and a one-time staff access code that is bound to a pre-assigned name.
- Work a department queue: pause/resume the queue, call the next student or a specific ticket, complete, mark as no-show, cancel, and reorder tickets.
- Switch between departments and read the recent history of completed tickets.
- Review anonymous feedback for the managed department, reply to it, and remove inappropriate entries.
- Optionally send a "your turn" email through Resend. The recipient address is resolved from the student's Supabase Auth account — no address is hardcoded.

### System Admin

- Open the **Admin Console** with system-wide queue and user oversight.
- Review metrics: token volume over time, status breakdown, tokens per department, staff workload, top resolvers and frequent submitters.
- Browse student, staff and admin accounts, suspend or reactivate a profile, and permanently delete a user.
- Administrative mutations run with the Supabase service-role key, but only after the same server-side admin check that guards the console has passed.

### PWA / Android workflow

- The web app is installable: `public/manifest.json` declares a standalone, portrait-oriented app with 192px and 512px icons, and a service worker caches the shell for offline use of the static pages.
- Queue operations always require a live connection to Supabase — there is no offline queue mode.
- `.github/workflows/build-android.yml` runs on pushes to `main` (and on manual dispatch). It creates an isolated Capacitor 6 project, points it at the deployed web app, and uploads a **debug APK** as the `tokenflow-android-native-app` artifact. It does not build the Next.js application itself and does not produce a signed release build.

---

## Architecture

```
Browser (PWA / Capacitor wrapper)
        │
        ▼
Next.js App Router  ──►  Middleware (Supabase session, role-aware redirects)
        │
        ├── Server Components ──► Supabase (Postgres, Realtime)
        └── Server Actions   ──► Supabase (Auth + data)  /  Resend (email)
```

Key points:

- Authentication is Supabase Auth. Sessions are read with `supabase.auth.getUser()` on the server, never from a client-supplied value.
- Role-based access control is implemented with the shared `isAdmin()` helper in `src/lib/auth.ts`, which grants System Admin access when the profile role is `admin` **or** when the authenticated email matches `ADMIN_EMAIL` (case-insensitive). The helper is Edge-safe and is reused by the middleware, layouts, pages and Server Actions.
- Admin Server Actions verify the caller with a normal (user-scoped) Supabase client first and only then create a service-role client for privileged writes.
- Staff Server Actions verify `profile.role === 'staff'` before reading or modifying any ticket or feedback record.
- Realtime subscriptions (`postgres_changes`) refresh the UI whenever tokens, departments or feedback change.

Full details: **[docs/system_architecture.md](docs/system_architecture.md)** · Product requirements: **[docs/PRD.md](docs/PRD.md)**

---

## Database

The reference schema lives in [`supabase/schema.sql`](supabase/schema.sql) and is **not applied automatically** — review it and apply it to your Supabase project (SQL editor or `supabase db push`).

| Object | Purpose |
| --- | --- |
| `departments` | Service counters shown on the directory and campus map (`name`, `location_zone`, `avg_service_minutes`, `is_active`). |
| `profiles` | One row per Auth user: `role` (`student` / `staff` / `admin`), `full_name`, `department_id`, `avatar_url`, `year`, `branch`, `status` (`active` / `suspended`). |
| `tokens` | Queue tickets: `student_id`, `department_id`, `daily_queue_number`, `status` (`waiting`, `called`, `completed`, `cancelled`, `snoozed`, `resolved`), `joined_at`. |
| `feedbacks` | Anonymous feedback per department with `status` (`pending` / `resolved`) and `reply_message`. |
| `staff_codes` | One-time staff registration codes (`code`, `assigned_name`, `is_used`). |
| `department_wait_counts` | View with `department_id` and `waiting_count` per department (includes departments with zero waiting tickets). |
| `join_queue_atomic(uuid)` | Transaction-safe RPC that assigns the next queue number and inserts the ticket. |

`joinQueue()` calls `join_queue_atomic` first and falls back to the previous "max + 1, then insert" path **only** when the function has not been deployed yet (PostgREST `PGRST202` / SQLSTATE `42883`). Every other database error is surfaced to the user. Race-free queue numbering therefore only applies once the RPC is deployed.

Objects that are intentionally **not** defined in `schema.sql` because they depend on project configuration are listed in the "Prerequisites" section at the bottom of that file: row level security policies, profile auto-provisioning, the `delete_user` RPC used by account deletion, the `avatars` storage bucket, and the Realtime publication.

---

## Local setup

### 1. Requirements

- Node.js 20+
- A Supabase project (Auth, Postgres, Realtime and Storage enabled)

### 2. Install dependencies

```bash
npm install
```

### 3. Configure the environment

Copy the template and fill in the values:

```bash
cp .env.example .env.local
```

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
RESEND_API_KEY=
ADMIN_EMAIL=
```

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Project URL, exposed to the browser. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Public anon key, exposed to the browser. |
| `SUPABASE_SERVICE_ROLE_KEY` | for admin actions | Server-only key used **after** the admin check. Never expose it to the client. |
| `RESEND_API_KEY` | optional | Enables "your turn" call emails. Without it the feature is skipped. |
| `ADMIN_EMAIL` | optional | Email address that always receives System Admin access, even without an `admin` profile role. |

### 4. Prepare the database

Apply [`supabase/schema.sql`](supabase/schema.sql) to the project and complete the prerequisites listed at the end of that file (RLS policies, profile provisioning, `delete_user` RPC, `avatars` bucket, Realtime publication).

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 6. Verify the build

```bash
npx tsc --noEmit
npm run lint
npm run build
```

TypeScript strict mode and ESLint are enforced during `next build` — the build checks are not skipped.

---

## Project structure

```
src/
  app/
    (app)/            authenticated area (departments, ticket, inbox, profile, staff, admin)
    login/            sign-in / sign-up / password reset
    offline/          PWA offline fallback page
    auth/callback/    Supabase auth callback route
  components/         navbar, 2D campus map, UI primitives
  lib/auth.ts         Edge-safe isAdmin() authorization helper
  types/database.ts   shared domain types
  utils/supabase/     browser and server Supabase clients
supabase/schema.sql   reference schema, view and atomic queue RPC
docs/                 architecture documentation and product requirements
```

---

## Known limitations

- **Queue numbering fallback.** Until `join_queue_atomic` is deployed in the Supabase project, the legacy fallback can assign duplicate queue numbers under concurrent joins.
- **Staff permissions are role-wide.** Any staff account can manage every department. Department-scoped access is not implemented yet.
- **No automated tests.** The project is verified with TypeScript, ESLint and a production build only.
- **Account deletion is not transactional.** The `delete_user` RPC must exist in the project; the profile, tickets, feedback and the Auth user are removed by that function.
- **Email requires Resend configuration.** A verified sender (or domain) and an API key are needed; notifications are skipped silently when they are missing.
- **External Supabase configuration.** Row level security, profile provisioning, the `avatars` bucket and the Realtime publication are project-specific and must be set up manually.
- **Staff codes are not protected by RLS in every deployment.** Code redemption is validated server-side, but the table itself should not be exposed to the `anon` role.
- **Android artifact is a debug wrapper.** The CI workflow points a Capacitor shell at a hard-coded deployment URL and produces an unsigned debug APK — not a store-ready build.
- **No offline queue.** The service worker only provides the app shell; joining, tracking and staff actions need a live connection.
- **Single deployment URL.** The Android workflow is tied to one hosted URL and must be updated when the deployment changes.

---

## Documentation

- [docs/system_architecture.md](docs/system_architecture.md) — components, data flow, authorization model and database design
- [docs/PRD.md](docs/PRD.md) — product requirements
