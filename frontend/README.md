# Bookify Frontend

Next.js 16 App Router, React 19, TypeScript, and CSS Modules. The home page renders
a public service catalogue from the Express API. Users can select a service through
the URL, choose an active assigned specialist, select a date and slot, and confirm
an appointment.

## Source structure

```text
src/
  app/
    (booking)/                  Public home and business booking pages with a shared layout
      _booking/                 Guest booking forms, catalogue loaders, and styles
    business/
      page.tsx                  Dashboard, sign-in, and onboarding entry point
      _account/                 Owner sign-in and business creation
      _bookings/                Booking list, status updates, and rescheduling
      _services/                Services and specialist assignments
      _specialists/             Specialist management
      _schedule/                Weekly hours and date overrides
  shared/                       Cross-route booking code, catalogue contracts, auth, and UI
```

Start with the page for the URL you are changing. This follows the
[Next.js colocation approach](https://nextjs.org/docs/app/getting-started/project-structure#split-project-files-by-feature-or-route).
The `(booking)` route group gives `/` and `/book/[businessId]` a common layout
while preserving their URLs. Folders prefixed with `_` hold private
implementation files and are excluded from routing.

Keep related components, `*.actions.ts` Server Actions, `*.api.ts` requests,
and `*.schema.ts` response parsers in the same section. Place named contracts,
status enums, and lookup tables in that section's `types/`, `enums/`, and
`constants/` directories as needed. Use relative imports within a route area
and `@/shared/` for code reused across the application, such as availability
requests used by both guest and staff booking.

## Local development

Use Node.js 24 or newer and pnpm (12.15.0 was used for the current lockfile).
Run commands from the repository root:

```sh
pnpm -C frontend install
pnpm -C frontend dev
```

First prepare and start the backend in a separate terminal:

```sh
docker compose up -d --wait postgres
pnpm -C backend db:generate
pnpm -C backend db:migrate
pnpm -C backend db:seed
pnpm -C backend dev
```

Open http://localhost:3000 and choose **Bookify Demo Studio** from the business
directory. It offers Beard trim (15 minutes) and Haircut (30 minutes).
Inactive Hair coloring is excluded by the API.

## Server environment

The defaults work with the local seeded backend. Optionally copy .env.example to
.env.local in frontend (preserve any existing file), then change:

| Variable            | Default                              | Purpose                                                |
| ------------------- | ------------------------------------ | ------------------------------------------------------ |
| BACKEND_API_URL     | http://127.0.0.1:4000                | Backend origin reachable from the Next.js server       |

Restart Next.js after changing environment configuration. These are server variables,
not NEXT_PUBLIC variables. The three environment files have separate consumers:
root .env for Compose, backend/.env for Express, frontend/.env.local for Next.js.
In deployment, use an API address reachable from the Next.js host; loopback is
only correct when both processes run on the same host/network namespace.

## Styling

The app layout provides the Astryx Neutral theme to public booking and the
business dashboard. Use Astryx for controls, calendars, dialogs, disclosures,
and tables. Use Tailwind utilities for layout and spacing, and Astryx tokens
for colors and surfaces. CSS Modules can compose utilities with `@apply`
for repeated classes and selectors.

The shared date field submits the selected calendar day as `YYYY-MM-DD`,
independent of how the field displays it. Hidden form inputs carry route
parameters and selected specialist IDs to the existing server actions.

The Tailwind theme bridge, prebuilt Astryx styles, and Bookify base styles
are imported in `src/app/globals.css`.

## Data flow and states

The browser requests the home page from Next.js. Its async Services Server
Component calls `getBusinessServices` in [services.api.ts](<src/app/(booking)/_booking/services.api.ts>),
which fetches `GET /api/businesses/:businessId/services` from Express. Express owns Prisma queries
and business rules; Next.js does not connect to PostgreSQL.

The data module delegates catalogue configuration to [catalogue-config.ts](src/shared/booking/catalogue-config.ts)
and response parsing to [services.schema.ts](src/shared/catalogue/services.schema.ts),
with types in [services.types.ts](src/shared/catalogue/types/services.types.ts). Configuration is read inside
the request function, so invalid settings still produce the catalogue error state.
No generic HTTP client is introduced.

The server-only marker prevents importing the data module into a Client Component.
The API origin is not passed to browser code. This server-to-server request needs
no browser CORS configuration. No proxy route or client data-fetching library is used.

The component calls connection() inside Suspense to defer data loading until an
incoming request; production builds do not need the API running. Suspense renders
a loading message while the service list is pending. Fetch uses cache: no-store
and a five-second timeout. Reloading or submitting Try again performs a new request.

The response JSON is validated at runtime before rendering. TypeScript alone cannot
validate an external HTTP response. Empty lists, missing businesses, non-OK responses,
invalid payloads, configuration errors, and timeouts have explicit UI states. Failures
show a generic message without exposing backend diagnostics. Error states are page
content with HTTP 200; this initial catalogue does not translate backend status codes
into the document's HTTP status.

Layout metadata identifies Bookify. CSS Modules provide responsive catalogue styles;
the system font stack avoids external font downloads during builds.

## Specialist data loading

[specialists.api.ts](<src/app/(booking)/_booking/specialists.api.ts>) provides the server-only `getServiceSpecialists(serviceId)`
loader for the configured business. It validates the service UUID before fetching
the public specialists endpoint, reuses the catalogue configuration, disables
caching, and applies a five-second timeout.

[specialists.schema.ts](src/shared/catalogue/specialists.schema.ts) validates responses from unknown JSON and retains
only specialist IDs and names. Empty lists are successful results. Validated API
404 codes distinguish missing businesses from missing/inactive services; unexpected
404 bodies, invalid JSON, other HTTP errors, configuration errors and network failures
produce an unavailable result without logging response details.

Loader outcomes use [SpecialistsLoadStatus](src/shared/catalogue/enums/specialists-load-status.enum.ts).
Backend modules are not imported into the frontend.

## Service selection

Service links navigate to `/book/<business-id>?serviceId=<uuid>` using Next.js navigation. The URL is
the source of selection state, so reloads and browser back/forward retain the selection.
Links contain only the new service ID, dropping any previous specialist selection.
Business, service, and specialist cards use Astryx ClickableCard with Next.js
Link navigation. Selected services and specialists have a high-contrast outline
and badge, and their links include the selected state in the accessible label.
The service grid and booking panel are visible throughout selection.
`Change service` clears the current booking selection.
The Astryx search field filters the visible catalogue by partial service name
without changing the booking URL or requesting more data.

The Services Server Component reads asynchronous page search parameters inside
Suspense. It validates a single canonical service UUID and checks that it belongs
to the current active catalogue before loading specialists. Repeated parameters,
empty/malformed UUIDs and missing/inactive services show explicit selection states.
Uppercase UUIDs are accepted. Changing the service returns to the business's catalogue.

[The specialists component](<src/app/(booking)/_booking/specialists.tsx>) loads and displays specialists in a nested Suspense boundary
keyed by service ID. Loading, empty, missing-business, unavailable-service and failure
states are handled. The retry GET form retains the selected service ID. No browser
fetch to Express or global client state is introduced.

Specialist links add `specialistId` to the URL while retaining `serviceId`. A single
canonical specialist UUID must match an entry in the freshly loaded specialist list
before the availability calendar is displayed. Repeated/malformed IDs and unavailable specialists
show explicit states. Uppercase UUIDs are accepted. A specialist ID without a service
does not produce a selection. Even a single specialist requires explicit selection.

The booking panel shows the service and duration and highlights the selected specialist. Clearing the specialist retains
the service. Changing the service
clears the specialist, and retrying a failed load retains a well-formed specialist ID
for revalidation.

## Date and time selection

Once the selected specialist matches an active assignment, the booking panel
displays the current month in the business time zone. The calendar uses Astryx's
month grid hook and marks days with 1–5, 6–10, or 11+ available starts. Month
navigation adds `month=YYYY-MM`. Selecting a day adds `date=YYYY-MM-DD`, keeps
the service and specialist IDs, and loads available times immediately.

[The appointment selection component](<src/app/(booking)/_booking/appointment-selection.tsx>)
renders the calendar and loads the individual time slots in a separate Suspense boundary.
[The availability slots component](<src/app/(booking)/_booking/availability-slots.tsx>) loads schedule slots using the server-only
`getSpecialistAvailability` loader. Slot links add the UTC `startsAt`
to the URL. The server highlights a time only when the start matches a slot in the
fresh response. An expired or invalid selection can be replaced. Retrying a temporary
failure keeps the date and the single requested start for revalidation.

Times use the business time zone from the response. When two slots share the same
formatted time, their UTC offsets are also shown. The date is a calendar day in
the business time zone. Slots reflect the working schedule and active bookings.

## Booking requests

When the public submission limit is reached, the form keeps the entered
contact details and shows when the customer can try again.

The public page shows the selected business's name and a clickable phone number
when configured. The contact form and receipt explain that staff will call the
customer's number to confirm the request. Staff make the callback after reviewing
the request in the dashboard.

The contact form appears after a selected start matches a slot in the current
availability response. A Next.js Server Action sends the customer's name and
phone with the selected date and UTC start to Express. Known contact validation
errors are displayed beside the corresponding input, and entered values remain
available for correction. The button is disabled while the request
is pending. A validated `201` displays the date, local time and booking reference
with a message that the business still needs to confirm the booking.
The receipt is held in form state for the current visit.

On `409`, the action redirects to the same service, specialist and date without the
stale start. The page reloads availability and prompts the user to select another
time. Other failures display a message asking the user to refresh availability
before trying again. Express validates the slot and PostgreSQL prevents a double
booking during the write.

## Customer sign-in

Use **Sign up** (`/register`) or **Sign in** (`/login`) in the public header.
The protected `/account` page displays the current customer's contact details.
Open the name menu to sign out. Customer sessions are separate from owner sessions.

Next.js Server Actions send credentials to Express and store the returned token
in the HTTP-only `bookify_customer_session` cookie until the server-provided expiry.
The cookie uses SameSite=Lax and requires HTTPS except in local development on
localhost or 127.0.0.1. The server verifies the token with Express before showing
account details. Signing out revokes the current session before clearing the cookie.

Booking links retain the business, service, specialist, month, date and start time
through sign-in and registration. The server restricts return destinations to
the directory, a local booking page or the account page. Selecting a time does
not reserve it. The contact step offers sign-in or guest checkout. Signed-in
customers can edit prefilled contacts for this visit without changing their profile.
The server checks that the account still matches the form before forwarding the
customer token to Express. A session change requires reviewing the selection again.

## Business dashboard

Visit `/business`, select **Create an owner account**, and register with email
and a password of at least 12 characters. Create a business with its name and
time zone. Each account can create one business. The dashboard links to
`/book/<business-id>`, where customers can book as guests.
The directory at `/` includes all businesses, including the demo and businesses
without services. Businesses created before owner accounts were introduced
remain unassigned to accounts.

Next.js stores the session in an HTTP-only cookie and sends the session token
to Express when making dashboard requests. Use HTTPS outside local development.
Select **Sign out** to revoke the current session.
Use the dashboard navigation to switch between **Bookings**,
**Services**, **Specialists**, and **Schedule**. **Bookings** is the default section. The URL
stores the active section and preserves booking filters and schedule selections
when switching sections.

The **Bookings** section shows customer contacts and booking status, with times
displayed in the business time zone and their UTC offsets. Dashboard responses
are private and are not cached.

New requests display **Pending confirmation** and reserve the selected time.
Use **Approve** to confirm a request or **Reject** to release its slot.
Use **Cancel booking** and approve the prompt to release a confirmed slot.
The dashboard shows rejected and cancelled bookings with their final status.

Select **Add booking** to make a confirmed booking for a client. Choose a
service, its assigned specialist, and a date. Select **Show available times**
to view slots in the business time zone, then choose a time and enter the
client's name and phone number. If another booking takes the slot before
submission, the form refreshes the available times and keeps the contact details.

Use **Reschedule** on an upcoming confirmed booking to choose a new date and
time for the same service and specialist. The booking keeps its original
duration. If the new time becomes unavailable, the original time stays booked
and the form reloads the available times.

Use **Today** for bookings starting on the current calendar day in the business
time zone. **Upcoming** is the default view, and **History** shows bookings that
have started, newest first. Only bookings with a future start can be reviewed
or cancelled.

Each view supports **Pending requests**, **Confirmed bookings**, **Rejected
bookings**, and **All bookings**. Cancelled confirmed bookings appear in **All
bookings**. Use **Booking specialist** to narrow the list independently of the
specialist selected for schedule editing. The URL stores the filters and page
position. Express applies the filters in PostgreSQL and returns up to 50 rows
per page. Changing a filter or view starts a new page sequence.

In **Schedule**, choose a specialist under **Weekly schedule** and select
**Show schedule**. The selection is stored in the `specialistId` URL parameter.
Active specialists are listed first, then inactive specialists, with each group
ordered by name and ID.
The schedule uses the business time zone, lists separate intervals for split
shifts, and marks days without intervals as **Day off**. **Back to booking**
opens the public booking page.

Open **Edit** for a weekday and pick a start and end time for each interval.
Choosing the start minute opens the end-time picker for the same interval.
Use **Add interval** for split shifts, or remove all intervals and save for a day off.
An end time of `24:00` marks the end of that day. The change affects recurring availability
for future booking requests and preserves existing appointments.

In **Schedule overrides**, choose a specialist and date, then select **Show
date**. Pick a start and end time for each interval and select **Save hours**, or use **Mark
day off** to close the date. **Restore weekly hours** removes the override and
uses the weekly hours again. The selected date uses the business time zone.
An override only affects new availability for that specialist and date.

**Services** lists each active or inactive service with its duration and
assigned specialists. Inactive specialists are marked, and services without
assignments show **Unassigned**.
Expand **Edit** to change a service's name, duration in minutes, active
status, or assigned specialists. Search for specialists by name and select them
to add tags. Use the remove button on a tag to remove its assignment. Removing
all tags leaves the service without specialists for new bookings. Existing bookings keep their specialist
and stored start and end times. The dashboard displays the current service name.

Select **Add service** to open the form in a dialog. Enter a name and duration,
and use the search field to choose one or more active specialists. The new service
is active and appears in the public catalogue. Guests can choose its assigned specialists and book any available
slot that fits the service duration.

In **Specialists**, the **Assigned services** column lists each specialist's
services. Inactive services are marked. Select **Add specialist** to open the creation dialog.
New specialists are active.
Assign services under **Services** and set working hours under **Schedule**
before clients can book them. Use **Edit** to change the name or **Deactivate**
to close new public bookings. Existing bookings, schedules, and service
assignments are retained. Inactive specialists remain visible in the dashboard.

### Planned business features

- Add an activity dashboard with a calendar heatmap. Each cell represents a
   date, and its color intensity reflects the number of bookings. Hovering
   over a cell shows the day's appointments, including time, client, service,
   and assigned specialist. Provide separate views for supervisors and
   specialists. Supervisors see bookings across their business, and specialists
   see only their own bookings.

## Verification

```sh
pnpm -C frontend lint
pnpm -C frontend exec tsc --noEmit
pnpm -C frontend build
```

Run pnpm -C frontend start after building to test the production server. If pnpm is
unavailable or Corepack selects a different major, run corepack pnpm@10.29.1 with
the same arguments from this directory.

No frontend test script or browser automation framework is configured. The initial
integration was checked against production HTML using the real seeded API, plus a
local HTTP fixture for empty, missing, malformed, failed, and timed-out responses,
and recovery on the next request. Visual browser checks remain manual.
