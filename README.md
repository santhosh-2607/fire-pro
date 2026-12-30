# FlameFix Pro — Gas Stove Services (Angular)

A working Angular web application for a gas stove service business. It covers the full
customer-to-completion journey: a marketing landing page, an online booking form, a
service-request tracker with status workflow, technician assignment, and an operations
dashboard with live KPIs.

Built with **Angular 20**, **standalone components**, **Angular Router** (lazy-loaded
routes), **signals-based services**, **reactive forms** and plain **SCSS** (no UI library).

---

## Quick start

```bash
npm install
npm start          # dev server on http://localhost:4200
npm run build      # production build into dist/
```

Requirements: Node.js 20.x (Angular 20 supports Node 20; Angular 21+ needs Node 22+).

---

## Features

### 1. Landing page (`/`)
- Hero with service promise, trust badges and headline stats.
- Nine service offerings with indicative pricing.
- Appliances we service (brands + stove/hob/range types).
- Four-step "how it works" process.
- Safety tips, technician team section, FAQ accordion and an emergency CTA band.

### 2. Booking / request form (`/book`)
Customer sign-in is required. The reactive form has full validation and collects:
customer name, phone, email, address, area, PIN code, **stove type**, brand,
**issue category**, issue description, **preferred date + time slot**, and priority.

- Custom validators: 10–15 digit phone, 6-digit PIN, no past dates, min lengths.
- Live **indicative quote** card that recalculates as the issue/stove/priority change.
- On submit: creates a ticket, shows a success panel with the generated ticket number
  (`GS-10xx`) and a "what happens next" timeline.
- Customers can review their own booking status and visit details at `/my-requests`.

### 3. Service requests (`/requests`)
- KPI strip: total, pending, in-progress, completed.
- Status filter chips (All / Pending / Scheduled / In Progress / Completed / Cancelled)
  with live counts, free-text search and four sort modes.
- Responsive table (desktop) that becomes a card list on narrow screens.
- Empty state when filters match nothing.

### 4. Request detail (`/requests/:id`)
- Status, priority and assignment badges; four-step progress tracker.
- Full booking details, customer description and a chronological **activity log**.
- **Status workflow actions**: `Pending → Scheduled → In Progress → Completed`
  (plus cancel). Only legal transitions are offered.
- **Technician assignment** dropdown (auto-schedules a pending ticket on assignment).
- Internal notes, final-amount billing, call-customer and delete actions.

### 5. Technicians (`/technicians`)
- Admin-only roster for workload, assignments and availability.
- Team summary (available / on job / off duty, open jobs, ratings).
- "Waiting for assignment" queue with inline technician selection.
- Roster cards with skills, zones, live workload bar and current job list.
- Click a status badge to cycle availability.

### 6. Dashboard (`/dashboard`)
- KPIs: total requests, pending, completed, active pipeline, urgent open,
  billed revenue, open pipeline value, average resolution time.
- 7-day trend chart (bookings received vs jobs completed) drawn with CSS bars.
- Status breakdown, "needs attention" list and most-common-issues bars.
- Team snapshot — all figures are `computed()` from the request store, so they
  update instantly when you create or move a ticket.

### 7. Technician dashboard (`/technician-dashboard`)
- Technicians sign in separately and see only jobs assigned to their work email.
- Assigned technicians can start and complete jobs; the database validates each transition.

Admin routes use the configured administrator email. Customer and technician accounts use
separate sign-in pages and cannot access admin request management or team views. Login credentials
are managed by Supabase Auth; they are not stored in the application source. Before signing in:

1. Use the project's **publishable** (or legacy `anon`) key in `SUPABASE_PUBLISHABLE_KEY` in
   `src/app/core/services/supabase-auth.config.ts`. Never use a service-role/secret key in browser code.
2. Create/enable the administrator account in Supabase Authentication with email/password sign-in.
   Keep its email aligned with `ADMIN_EMAIL` and the admin email in the role-access migration.
3. Apply both SQL migrations in `supabase/migrations/` in filename order in the Supabase SQL Editor.
   The second migration requires customer accounts for booking, scopes customer and technician
   request reads, and restricts roster changes to the configured admin.
4. Create technician email/password accounts in Supabase Auth. The email addresses must match
   technician records in `src/app/core/data/mock-data.ts`. Sign in as admin and open the
   Technicians page once to seed the technician roster before technicians sign in.
5. Restart the Angular app after applying the migrations. Supabase is the source of truth;
   the app loads only the records allowed for the signed-in role and reports failed writes.

Customers can create an account at `/register` and sign in at `/login`; successful sign-in
continues to booking. Technician sign-in is at `/technician-login`; administrator sign-in remains
at `/admin-login`. Customers and technicians cannot access the operations dashboard.

---

## Architecture

```
src/app/
├── app.ts / app.html / app.scss        Shell: header nav, footer, toasts
├── app.config.ts                       Providers (router, input binding, scrolling)
├── app.routes.ts                       Lazy-loaded routes + page titles
├── core/
│   ├── models/
│   │   ├── service-request.model.ts    ServiceRequest, status enums, labels, transitions
│   │   └── technician.model.ts         Technician + workload types
│   ├── data/
│   │   ├── mock-data.ts                5 technicians + 15 seeded requests
│   │   └── pricing.ts                  Single source of truth for quotes
│   └── services/
│       ├── service-request.service.ts  CRUD, status flow, assignment, dashboard stats
│       ├── technician.service.ts       Roster + live workload (computed)
│       └── toast.service.ts            Transient notifications
├── shared/
│   └── status-badge.pipe.ts            friendlyDate pipe
└── features/
    ├── home/          Landing page
    ├── booking/       Booking form + live quote
    ├── requests/      Admin list + detail
    ├── technicians/   Admin assignment view
    ├── customer-requests/ Customer booking tracker
    ├── technician-dashboard/ Assigned job board
    └── dashboard/     KPIs and charts
```

### Data handling
All view state lives in **Angular signals** inside the services, so every view is reactive
with no manual subscriptions. The technician roster is initialized from `mock-data.ts` when
the database has no roster yet; Supabase stores bookings and operations changes. Local storage
holds a working copy, while each protected view reloads its role-scoped data from Supabase.

Swapping in a real backend means changing only `ServiceRequestService` and
`TechnicianService` — the components depend on the service API, not on the mock data.

---

## Design system

Global tokens and component classes live in `src/styles.scss`: colour scales, radius,
shadow and typography variables, plus `.card`, `.btn`, `.badge`, `.stat`, `.bar`,
`.timeline`, `.tracker`, form controls and a responsive grid. Breakpoints are defined at
**1080px, 960px, 720px and 420px**; the header collapses to a mobile drawer below 960px.

---

## Verification

- `npm run build` completes with no errors; routes are emitted as separate lazy chunks.
- `npm start` serves the app on `http://localhost:4200`.
- All six routes return HTTP 200 and render their content.
