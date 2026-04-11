# TokenFlow — System Architecture

> **Digital Virtual Queue Management System for Campus Departments**

---

## 1. High-Level Overview

TokenFlow is a **full-stack, real-time virtual queue management system** built for a campus environment. It allows **students** to join department queues remotely, **staff** to manage those queues in real-time, and a **supreme admin** to oversee the entire system with elevated privileges.

```mermaid
graph TB
    subgraph "Client Layer"
        S["🎓 Student Browser"]
        ST["👩‍💼 Staff Browser"]
        A["🛡️ Admin Browser"]
    end

    subgraph "Application Layer — Next.js 14 (App Router)"
        MW["Middleware (Auth Guard)"]
        RSC["React Server Components"]
        RCC["React Client Components"]
        SA["Server Actions"]
    end

    subgraph "Backend-as-a-Service — Supabase"
        AUTH["Supabase Auth"]
        DB["PostgreSQL Database"]
        RT["Supabase Realtime"]
        RLS["Row Level Security"]
    end

    subgraph "External Services"
        RE["Resend Email API"]
    end

    S & ST & A --> MW
    MW --> RSC
    RSC --> RCC
    RCC --> SA
    SA --> AUTH & DB
    DB --> RT
    RT -.->|WebSocket| RCC
    SA --> RE
```

---

## 2. Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Framework** | Next.js (App Router) | 14.2.15 | SSR, routing, server actions |
| **Language** | TypeScript | ^5 | Type safety |
| **UI Library** | React | ^18 | Component rendering |
| **Styling** | TailwindCSS | ^3.4.1 | Utility-first CSS |
| **UI Components** | Lucide React | ^1.6.0 | Icon system |
| **Animation** | Framer Motion | ^12.38.0 | Motion & transitions |
| **3D Rendering** | React Three Fiber + Drei | ^8.18 / ^9.122 | 3D campus visualization |
| **Charts** | Recharts | ^3.8.1 | Admin analytics dashboards |
| **Auth / DB** | Supabase (SSR + JS) | ^0.9 / ^2.100 | Auth, Postgres, Realtime |
| **Email** | Resend | ^6.9.4 | Transactional email dispatch |
| **Font** | Inter (Google Fonts) | — | Typography |

---

## 3. Project Structure

```
TokenFlow/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── layout.tsx                # Root layout (Inter font, dark mode shell)
│   │   ├── page.tsx                  # Root page (redirects)
│   │   ├── globals.css               # Global styles
│   │   │
│   │   ├── login/                    # 🔓 Public — Authentication
│   │   │   ├── page.tsx              # Login page shell
│   │   │   ├── login-form.tsx        # Multi-mode auth form (client)
│   │   │   └── actions.ts            # Server actions: login, signup, OTP, password reset
│   │   │
│   │   ├── auth/
│   │   │   └── callback/
│   │   │       └── route.ts          # OAuth code exchange handler
│   │   │
│   │   ├── admin/                    # (Empty — reserved)
│   │   │
│   │   └── (app)/                    # 🔒 Protected route group
│   │       ├── layout.tsx            # Auth guard + Navbar injection
│   │       │
│   │       ├── departments/          # 🎓 Student — Queue Selection
│   │       │   ├── page.tsx          # SSR: fetch departments + wait counts
│   │       │   ├── department-list.tsx # Client: heatmap + join modal
│   │       │   └── actions.ts        # Server action: joinQueue
│   │       │
│   │       ├── ticket/[id]/          # 🎓 Student — Live Ticket Tracker
│   │       │   ├── page.tsx          # SSR: fetch token + position
│   │       │   ├── ticket-tracker.tsx # Client: realtime tracker
│   │       │   └── actions.ts        # Server actions: snooze, cancel, feedback
│   │       │
│   │       ├── inbox/                # 🎓 Student — Feedback Inbox
│   │       │   ├── page.tsx          # SSR: fetch student's feedbacks
│   │       │   └── student-inbox-client.tsx
│   │       │
│   │       ├── profile/              # 🎓 Student — Profile Settings
│   │       │   ├── page.tsx          # SSR: fetch profile
│   │       │   ├── profile-form.tsx  # Client: edit name, avatar, year, branch
│   │       │   └── actions.ts        # Server actions: updateProfile, deleteAccount
│   │       │
│   │       ├── staff/                # 👩‍💼 Staff Portal
│   │       │   ├── dashboard/
│   │       │   │   ├── page.tsx      # SSR: fetch tokens for dept
│   │       │   │   ├── staff-dashboard.tsx # Client: queue management
│   │       │   │   └── actions.ts    # Server actions: call, complete, reorder, etc.
│   │       │   └── feedback/
│   │       │       ├── page.tsx      # SSR: fetch feedbacks for dept
│   │       │       └── staff-feedback-client.tsx # Client: reply & resolve
│   │       │
│   │       └── admin/                # 🛡️ Supreme Admin Dashboard
│   │           └── dashboard/
│   │               ├── page.tsx      # SSR: fetch ALL profiles, tokens, departments
│   │               ├── admin-dashboard-client.tsx # Client: user management
│   │               ├── admin-metrics.tsx # Client: analytics engine
│   │               └── actions.ts    # Server actions: suspend, delete (service_role)
│   │
│   ├── components/
│   │   ├── navbar.tsx                # Role-aware navigation bar
│   │   ├── campus-map.tsx            # Interactive 2D heatmap with SVG
│   │   └── ui/
│   │       └── button.tsx            # Shadcn/ui Button variant
│   │
│   ├── hooks/
│   │   └── use-toast.ts              # Simple alert-based toast hook
│   │
│   ├── lib/
│   │   └── utils.ts                  # cn() class merge utility
│   │
│   ├── utils/
│   │   └── supabase/
│   │       ├── client.ts             # Browser Supabase client
│   │       └── server.ts             # Server Supabase client (cookies)
│   │
│   └── middleware.ts                 # Edge middleware: auth + routing guard
│
├── .env.local                        # Environment secrets
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── next.config.mjs                   # Ignores TS/ESLint errors in builds
```

---

## 4. Database Schema (Supabase PostgreSQL)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 (FK: id)"
    PROFILES ||--o{ TOKENS : "1:N (student_id)"
    PROFILES ||--o{ FEEDBACKS : "1:N (student_id)"
    PROFILES }o--|| DEPARTMENTS : "N:1 (department_id, staff only)"
    DEPARTMENTS ||--o{ TOKENS : "1:N (department_id)"
    DEPARTMENTS ||--o{ FEEDBACKS : "1:N (department_id)"

    DEPARTMENTS {
        uuid id PK
        text name
        text location_zone
        int avg_service_minutes "default: 5"
        bool is_active "default: true"
        timestamptz created_at
    }

    PROFILES {
        uuid id PK "FK → auth.users.id"
        text role "CHECK: student | staff"
        text full_name
        uuid department_id FK "nullable (staff only)"
        text avatar_url "nullable"
        text year "nullable"
        text branch "nullable"
        text status "default: active"
        timestamptz created_at
    }

    TOKENS {
        uuid id PK
        uuid student_id FK "→ profiles.id"
        uuid department_id FK "→ departments.id"
        int daily_queue_number
        text status "CHECK: waiting|called|completed|cancelled|snoozed"
        timestamptz joined_at
    }

    FEEDBACKS {
        uuid id PK
        uuid student_id FK "→ profiles.id"
        uuid department_id FK "→ departments.id"
        text message
        text status "default: pending"
        text reply_message "nullable"
        timestamptz created_at
    }

    STAFF_CODES {
        text code PK
        text assigned_name
        bool is_used "default: false"
    }
```

> [!IMPORTANT]
> **Row Level Security (RLS)** is enabled on `departments`, `profiles`, `tokens`, and `feedbacks`. The `staff_codes` table has RLS **disabled** (used during registration verification).

### Table Summary

| Table | Rows | RLS | Purpose |
|-------|------|-----|---------|
| `departments` | 3 | ✅ | Academic departments (Admissions, Scholarship, Exam Cell) |
| `profiles` | 16 | ✅ | User profiles linked to `auth.users` |
| `tokens` | 23 | ✅ | Queue tickets with lifecycle status |
| `feedbacks` | 1 | ✅ | Anonymous student feedback + staff replies |
| `staff_codes` | 3 | ❌ | One-time-use access codes for staff registration |

---

## 5. Authentication & Authorization Model

```mermaid
flowchart TD
    U["User visits /login"] --> FORM["LoginForm Component"]
    FORM --> ROLE{"Select Role"}
    
    ROLE -->|Student| STULOG["Email + Password"]
    ROLE -->|Staff| STALOG["@viva-technology.org email + Password"]
    ROLE -->|Admin| ADMLOG["Hardcoded Supreme Credentials"]
    
    STULOG --> SUPAAUTH["Supabase Auth signInWithPassword"]
    STALOG --> DOMAIN["Domain barrier check"]
    DOMAIN -->|Pass| SUPAAUTH
    DOMAIN -->|Fail| REJECT["❌ Access Denied"]
    
    ADMLOG --> GODMODE["Set god_mode cookie (7 days)"]
    GODMODE --> ADMIN_DASH["/admin/dashboard"]
    
    SUPAAUTH --> CROSSROLE["Cross-role verification"]
    CROSSROLE -->|student| DEPT["/departments"]
    CROSSROLE -->|staff| STAFF_DASH["/staff/dashboard"]
    CROSSROLE -->|mismatch| SIGNOUT["Sign out + Error"]
    
    subgraph "Registration Path"
        SIGNUP["Signup Form"] --> STAFFCHECK{"Is Staff?"}
        STAFFCHECK -->|Yes| VERIFY_CODE["Validate staff_codes table"]
        VERIFY_CODE --> NAME_MATCH["Name matching check"]
        NAME_MATCH -->|Pass| CREATE_USER
        STAFFCHECK -->|No| CREATE_USER["Supabase Auth signUp"]
        CREATE_USER --> UPDATE_PROFILE["Update profiles table"]
        UPDATE_PROFILE --> BURN_CODE["Burn staff code (is_used=true)"]
    end
```

### Three-Tier Role System

| Role | Access Level | Auth Method | Capabilities |
|------|-------------|-------------|-------------|
| **Student** | Standard | Email/Password (any domain) | Join queues, track tickets, snooze/cancel, submit feedback, manage profile |
| **Staff** | Elevated | `@viva-technology.org` email + one-time access code | Manage queues, call/complete/reorder tokens, reply to feedback, pause departments |
| **Supreme Admin** | God Mode | Hardcoded credentials → `god_mode` cookie | Full system visibility, suspend/delete users, analytics dashboard, service_role DB access |

> [!WARNING]
> The Supreme Admin uses a **hardcoded credential bypass** and a `god_mode` cookie. Admin actions use the `SUPABASE_SERVICE_ROLE_KEY` which bypasses RLS entirely. This is a development/demo pattern — not production-safe.

---

## 6. Middleware & Routing Guard

```mermaid
flowchart LR
    REQ["Incoming Request"] --> MW["middleware.ts"]
    MW --> PUBLIC{"Is Public Route?"}
    PUBLIC -->|Yes /login, /auth, etc.| LOGGED{"User or GodMode?"}
    LOGGED -->|Yes| REDIRECT_DASH["Redirect to dashboard"]
    LOGGED -->|No| ALLOW["Allow access"]
    
    PUBLIC -->|No| AUTH{"User or GodMode?"}
    AUTH -->|No| REDIRECT_LOGIN["Redirect to /login"]
    AUTH -->|Yes| PASS["Allow through"]
```

The middleware runs on the **Edge** for every request (except static assets). It:
1. Creates a Supabase server client to verify the `user` session
2. Checks `god_mode` cookie for admin bypass
3. Redirects unauthenticated users to `/login`
4. Redirects already-authenticated users away from public routes

The `(app)` route group layout provides a **second layer** of auth validation on the server side, fetching the user profile and injecting context into the `Navbar`.

---

## 7. Real-Time Data Flow

```mermaid
sequenceDiagram
    participant Student as Student Browser
    participant Staff as Staff Browser
    participant SA as Next.js Server Action
    participant DB as Supabase PostgreSQL
    participant RT as Supabase Realtime

    Staff->>SA: callNextToken(deptId)
    SA->>DB: UPDATE tokens SET status='called'
    SA->>Staff: { success: true }
    
    DB-->>RT: postgres_changes event (tokens table)
    
    RT-->>Student: WebSocket push (token updated)
    Student->>Student: Toast: "It's your turn!"
    Student->>Student: UI flash: green "Proceed" banner
    
    RT-->>Staff: WebSocket push (tokens changed)
    Staff->>Staff: router.refresh() → SSR re-fetch
```

### Realtime Channels Used

| Component | Channel Pattern | Table Monitored | Purpose |
|-----------|----------------|-----------------|---------|
| `DepartmentList` | `public-departments` | `tokens`, `departments` | Auto-refresh wait counts |
| `TicketTracker` | `token-{id}` | `tokens` (filtered by ID) | Live status updates to student |
| `TicketTracker` | `dept-{id}` | `tokens` (filtered by dept) | Recalculate position in queue |
| `TicketTracker` | `dept-status-{id}` | `departments` | Detect queue pause/resume |
| `StaffDashboard` | `staff-tokens-{id}` | `tokens` (filtered by dept) | Real-time queue refresh |
| `StaffDashboard` | `staff-dept-{id}` | `departments` | Sync department status |
| `StaffFeedbackClient` | `staff-feedbacks-solo-{id}` | `feedbacks` (filtered by dept) | New feedback notifications |

---

## 8. Server Actions Architecture

All mutations flow through Next.js **Server Actions** (`'use server'`). This provides:
- Server-side authentication checks on every action
- Direct database access without exposing API endpoints
- Automatic revalidation via `revalidatePath()`

```mermaid
graph LR
    subgraph "Login Actions"
        A1["login()"]
        A2["signup()"]
        A3["verifySignupOtp()"]
        A4["requestPasswordReset()"]
        A5["verifyResetOtp()"]
        A6["clearGodMode()"]
    end

    subgraph "Student Actions"
        B1["joinQueue()"]
        B2["snoozeToken()"]
        B3["cancelToken()"]
        B4["submitFeedback()"]
        B5["updateProfile()"]
        B6["deleteAccount()"]
    end

    subgraph "Staff Actions"
        C1["callNextToken()"]
        C2["updateTokenStatus()"]
        C3["toggleDepartmentStatus()"]
        C4["staffCancelToken()"]
        C5["moveToken()"]
        C6["resolveFeedback()"]
        C7["deleteFeedback()"]
    end

    subgraph "Admin Actions (Service Role)"
        D1["updateProfileStatus()"]
        D2["deleteProfile()"]
    end

    B1 & B2 & B3 & B4 -->|"anon key"| DB[(Database)]
    C1 & C2 & C3 & C4 & C5 & C6 & C7 -->|"anon key + RLS"| DB
    D1 & D2 -->|"service_role key (bypasses RLS)"| DB
```

---

## 9. Component Architecture

```mermaid
graph TD
    ROOT["RootLayout"]
    ROOT --> LOGIN_P["Login Page"]
    ROOT --> APP_LAYOUT["(app) Layout — Auth + Navbar"]
    
    LOGIN_P --> LOGIN_FORM["LoginForm (client)"]
    
    APP_LAYOUT --> NAV["Navbar (client)"]
    APP_LAYOUT --> DEPT_P["departments/page (server)"]
    APP_LAYOUT --> TICKET_P["ticket/[id]/page (server)"]
    APP_LAYOUT --> INBOX_P["inbox/page (server)"]
    APP_LAYOUT --> PROFILE_P["profile/page (server)"]
    APP_LAYOUT --> STAFF_D_P["staff/dashboard/page (server)"]
    APP_LAYOUT --> STAFF_F_P["staff/feedback/page (server)"]
    APP_LAYOUT --> ADMIN_P["admin/dashboard/page (server)"]
    
    DEPT_P --> DEPT_LIST["DepartmentList (client)"]
    DEPT_LIST --> CAMPUS_MAP["CampusMap (client)"]
    
    TICKET_P --> TICKET_TRACKER["TicketTracker (client)"]
    
    INBOX_P --> INBOX_CLIENT["StudentInboxClient (client)"]
    
    PROFILE_P --> PROFILE_FORM["ProfileForm (client)"]
    
    STAFF_D_P --> STAFF_DASH["StaffDashboard (client)"]
    
    STAFF_F_P --> STAFF_FB["StaffFeedbackClient (client)"]
    
    ADMIN_P --> ADMIN_DASH["AdminDashboardClient (client)"]
    ADMIN_DASH --> ADMIN_METRICS["AdminMetrics (client)"]

    style NAV fill:#4f46e5,color:#fff
    style CAMPUS_MAP fill:#059669,color:#fff
    style ADMIN_METRICS fill:#dc2626,color:#fff
```

### Rendering Strategy

| Component | Rendering | Rationale |
|-----------|-----------|-----------|
| Page files (`page.tsx`) | **Server (RSC)** | Fetch data securely, pass as props |
| Interactive components | **Client (`'use client'`)** | Handle state, realtime, user interactions |
| Layout files | **Server** | Auth checks, navbar data injection |
| Middleware | **Edge** | Low-latency auth guard |

---

## 10. Key User Flows

### Student Queue Journey

```mermaid
stateDiagram-v2
    [*] --> Login
    Login --> Departments : Authenticated
    Departments --> SelectDept : Click department / heatmap
    SelectDept --> JoinModal : View queue stats
    JoinModal --> TicketTracker : "Join Virtual Queue"
    
    state TicketTracker {
        Waiting --> Called : Staff calls your number
        Waiting --> Snoozed : Student snoozes
        Snoozed --> Waiting : Reassigned to back
        Called --> Completed : Staff marks complete
        Waiting --> Cancelled : Student cancels
        Called --> Cancelled : No-show by staff
    }

    TicketTracker --> Departments : Token resolved
    TicketTracker --> Feedback : Submit anonymous feedback
```

### Token Status Lifecycle

```mermaid
stateDiagram-v2
    direction LR
    [*] --> waiting : Student joins queue
    waiting --> called : Staff calls next
    waiting --> snoozed : Student snoozes
    waiting --> cancelled : Student/Staff cancels
    snoozed --> called : Staff calls
    snoozed --> cancelled : Cancelled
    called --> completed : Staff marks done
    called --> cancelled : No-show
    completed --> [*]
    cancelled --> [*]
```

---

## 11. Email Notification System

```mermaid
sequenceDiagram
    participant Staff as Staff Dashboard
    participant SA as Server Action
    participant Resend as Resend SMTP API
    participant Student as Student Email

    Staff->>SA: callNextToken() or updateTokenStatus('called')
    SA->>SA: dispatchCallEmail()
    SA->>SA: Fetch department name
    
    alt RESEND_API_KEY is set
        SA->>Resend: POST /emails/send
        Resend->>Student: HTML email: "It's your turn at {dept}!"
    else Key missing
        SA->>SA: Log: "SKIPPED - Missing API key"
    end
```

> [!NOTE]
> The email recipient is currently **hardcoded** to `mob810172@gmail.com` for Resend sandbox testing. In production, this would use the student's actual email from their auth profile.

---

## 12. Campus Heatmap Visualization

The `CampusMap` component renders a **2D interactive SVG-based campus layout** with heat-coded department buildings:

| Wait Count | Color | Visual |
|-----------|-------|--------|
| 0 (empty) | Gray `#71717a` | Dim building |
| 1–2 (fast) | Green `#10b981` | Green glow + badge |
| 3–5 (busy) | Amber `#f59e0b` | Amber glow + badge |
| 6+ (full) | Rose `#f43f5e` | Red glow + pulse badge |

Features:
- Hover-activated glow effects and scale animations
- Click-to-join integration with the queue modal
- Grid overlay background with compass rose
- Responsive layout using percentage-based positioning

---

## 13. Admin Analytics Engine

The `AdminMetrics` component provides a comprehensive analytics suite:

| Metric | Type | Data Source |
|--------|------|------------|
| Average Queue Age | KPI Card | Active tokens age calculation |
| Stale Tokens (48h+) | KPI Card | Tokens waiting >48 hours |
| Resolution Rate | KPI Card | completed/total × 100% |
| Peak Day Volume | KPI Card | Max daily token generation |
| Queue Trajectory | Area Chart | Daily generated vs completed |
| Status Breakdown | Donut Chart | Token status distribution |
| Tokens by Department | Pie Chart | Department workload |
| Staff Workload | Bar Chart | Active tokens per staff dept |
| Top Resolvers | Leaderboard | Staff with most completions |
| Frequent Submitters | Leaderboard | Students by token count |

---

## 14. Security Model

| Layer | Mechanism | Notes |
|-------|-----------|-------|
| **Transport** | HTTPS (Supabase + Vercel) | Encrypted in transit |
| **Authentication** | Supabase Auth (JWT sessions) | Cookie-based SSR sessions |
| **Authorization** | RLS policies + Server-side checks | Every server action verifies user auth |
| **Staff Guard** | Domain restriction + one-time codes | Only `@viva-technology.org` + valid `staff_codes` |
| **Cross-role** | Server-side role verification | Prevents student from accessing staff routes |
| **Admin** | `god_mode` cookie + service_role key | Bypasses RLS for admin operations |
| **Suspension** | Profile `status` field check | Suspended users blocked from `joinQueue()` |

> [!CAUTION]
> **Security Concerns for Production:**
> - Hardcoded admin credentials in source code
> - `god_mode` cookie without encryption or signature
> - `SUPABASE_SERVICE_ROLE_KEY` exposed in `.env.local` (standard for server-side, but ensure never leaked to client)
> - `next.config.mjs` ignores TypeScript and ESLint errors in builds
> - Hardcoded recipient email in `dispatchCallEmail()`

---

## 15. Environment Configuration

| Variable | Purpose | Scope |
|----------|---------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project API URL | Client + Server |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key | Client + Server |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase admin key (bypasses RLS) | Server only |
| `RESEND_API_KEY` | Resend email API key | Server only |

---

## 16. Data Flow Summary

```mermaid
graph LR
    subgraph "Read Path (SSR)"
        PAGE["Server Component page.tsx"] -->|createClient server| SUPA_S["Supabase Server Client"]
        SUPA_S -->|SELECT| DB["PostgreSQL"]
        DB -->|Data| PAGE
        PAGE -->|Props| CLIENT["Client Component"]
    end

    subgraph "Write Path (Server Actions)"
        CLIENT -->|Call action| ACTION["Server Action"]
        ACTION -->|createClient server| SUPA_SA["Supabase Server Client"]
        SUPA_SA -->|INSERT/UPDATE/DELETE| DB
        ACTION -->|revalidatePath| PAGE
    end

    subgraph "Push Path (Realtime)"
        DB -->|postgres_changes| RT["Supabase Realtime"]
        RT -->|WebSocket| SUPA_B["Supabase Browser Client"]
        SUPA_B -->|Callback| CLIENT
        CLIENT -->|router.refresh or setState| CLIENT
    end
```

---

## 17. Summary Statistics

| Metric | Count |
|--------|-------|
| **Total source files** | ~30 |
| **Server Components (pages)** | 8 |
| **Client Components** | 10 |
| **Server Action files** | 5 |
| **Server Actions** | 17 |
| **Database tables** | 5 |
| **Realtime channels** | 7 distinct patterns |
| **User roles** | 3 (student, staff, admin) |
| **External integrations** | 2 (Supabase, Resend) |
| **Departments** | 3 (Admissions, Scholarship, Exam Cell) |
