# Knowledge Base - Tokenflow

## System Architecture

### Frontend Layer
- **Environment:** Next.js 14 App Router.
- **UI Architecture:** Tailwind CSS paired with Shadcn UI.
- **Iconography:** Lucide React.
- **State/Fetch Management:** Fetching primarily handled via React Server Components. Component-level mutation uses Server Actions or Supabase Client handlers.
- **Realtime Layer:** Utilizing `@supabase/supabase-js`, specifically `.channel()` and `.on('postgres_changes', ...)` to bind local React state to database table mutations.

### Backend Layer
- **BaaS:** Supabase.
- **Datastore:** PostgreSQL.
  - `profiles`: Master user store tied to Supabase Auth.
  - `departments`: Institutional units.
  - `tokens`: Ephemeral state tracker mapping users to queues.
- **Storage:** Public/Private buckets assigned via Supabase Storage for Profile headshots.
- **Auth:** Standard Supabase Authentication. Roles assigned manually or via triggers.

### Queuing Algorithm & Metrics
- **Delay Calculation:** `Expected Wait Time = (Number of People Ahead) * (Department Average Service Minutes)`.
- **Snooze Logic:** Bumps the `daily_queue_number` sequentially down by ~3 virtual positions while ensuring it does not overwrite an existing actively-serving token.
- **Pause State:** Setting `departments.is_active` to false prevents new queue joints and suspends countdown estimations.

## Design Patterns

### Monochrome Styling
- Stick to White `#ffffff`, Grays (e.g., `zinc-50` to `zinc-900`), and pure Black `#000000` for 95% of UI elements.
- Primary CTA Actions (`Call Next`, `Join Queue`) should use standard deep Indigo `#4F46E5` or exact black `#000000` for sharp contrast.

### Error Handling & UX
- Emphasize Skeleton loading during asynchronous actions to reduce layout shift.
- Standardize all action completion notifications utilizing Radix/Shadcn Toast overlays. 
