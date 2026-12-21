# Bookify Backend

API for booking appointments with service providers. Built with Express 5,
TypeScript, and ESM.

## Getting started

Use Node.js 24 or newer and pnpm.

Run these commands from the repository root:

```sh
pnpm -C backend install
docker compose up -d --wait postgres
```

Create `backend/.env` from `backend/.env.example` if it does not already exist,
and set `DATABASE_URL` to match your database credentials. Apply migrations and
start the API:

```sh
pnpm -C backend db:migrate
pnpm -C backend dev
```

The server defaults to port `4000`. Automatic restarts on file changes are not
configured yet. If pnpm is not available directly, run `corepack pnpm` instead.

## Environment configuration

Copy `backend/.env.example` to `backend/.env` on first setup, set `DATABASE_URL`,
and optionally change `PORT`.
From the repository root in PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
```

The development command uses Node.js's `--env-file-if-exists=.env` flag to load
the file before application modules run. The path is relative to the backend
working directory. Do not overwrite an existing file. The file is optional if
required settings are provided through environment variables instead.
Variables already set in the process environment take precedence over the file.
Other startup commands must explicitly load the file or supply environment variables.

`src/config.ts` converts `process.env.PORT` from a string to a number and validates
it before the server starts. An unset value defaults to `4000`; an empty,
non-numeric, fractional, or out-of-range value stops startup with a clear error.
The allowed range is `1` through `65535`.

To override the port for one PowerShell session:

```powershell
$env:PORT = '4100'
pnpm -C backend dev
# After stopping the server, remove the override to use .env or the default again.
Remove-Item Env:PORT
```

Keep `.env` local: it is ignored by Git. Commit `.env.example` with non-secret
examples so other developers know which configuration options exist.

### Database connection string

`DATABASE_URL` is required. It must be a `postgres://` or `postgresql://` URL with
a host and database name. The example in `backend/.env.example` matches the root
Compose example; update it if you changed the root `.env` settings.

```text
postgresql://USER:PASSWORD@HOST:PORT/DATABASE
```

The backend runs on the host, so use `127.0.0.1` and the published database port.
The Compose service name `postgres` is a hostname for containers on the Compose
network; it is not the database hostname for the host Node.js process.
Percent-encode special characters in URL credentials, such as `@`, `#`, or `/`.
Never log the URL or commit real credentials.

URL validation only checks its structure. The startup SQL query verifies that
the database is reachable and that its credentials are accepted.

## Database pool and process lifecycle

`src/db.ts` exports one shared Prisma Client and one underlying `pg.Pool`.
The pool is passed to `PrismaPg`, so Prisma reuses the same connections and limits.
Creating the objects does not open connections immediately. The application owns
the external pool; `disposeExternalPool: false` prevents the adapter from closing it.

Application data access should use `prisma` from `src/db.ts`, for example:

```ts
import { prisma } from './db.js';

const services = await prisma.service.findMany({ where: { businessId } });
```

This is an example, not an implemented route. Use Prisma's transaction API for
future multi-query transactions; do not mix Prisma operations and a separately
checked-out pg connection expecting them to share a transaction.

Current limits:

- Connection acquisition timeout: 5 seconds.
- Database statement timeout: 5 seconds.
- Idle connection timeout: 10 seconds.
- Maximum connections: 10 per backend process, not across all backend instances.

Startup in `src/main.ts` follows this order:

```text
Validate configuration â†’ SELECT 1 â†’ Start listening for HTTP requests
```

If the connection check or HTTP startup fails, the backend closes its resources
and exits with a nonzero code. Logs include an error code without the connection
string. For example, `28P01` indicates rejected password authentication,
`ECONNREFUSED` indicates a refused connection, and `EADDRINUSE` means the HTTP port
is already occupied. Missing or malformed configuration fails during module loading,
before the pool is created.

On `SIGINT` (normally Ctrl+C) or `SIGTERM`, shutdown first stops accepting new HTTP
connections and waits for active requests, then calls `closeDatabase()`: Prisma disconnects first, and the application closes
the external pool in a finally block even if disconnection fails. Repeated shutdown requests do not close the pool twice. An unexpected
error on an idle pool connection also initiates shutdown, with a nonzero exit code.
A 10-second deadline forces termination if shutdown cannot complete. A forced OS
termination cannot run this cleanup; signal support varies by operating system.

## Database migrations

Prisma CLI, Client, and the PostgreSQL adapter are pinned to 7.10.1. Prisma Migrate
owns schema changes in `prisma/migrations`; the API uses Prisma Client through
`PrismaPg` and the shared `pg.Pool`. Migrations run explicitly, separately from HTTP startup.

Run these commands from the repository root:

```sh
pnpm -C backend db:migrate
pnpm -C backend db:status
pnpm -C backend db:validate
pnpm -C backend db:generate
```

`db:migrate` runs `prisma migrate deploy`: it applies pending migration SQL and
records history in `_prisma_migrations`. It does not generate the client or detect
all schema drift. `db:status` checks migration history; it is not a full schema audit.

`prisma7.config.ts` loads an optional backend `.env` using Node.js's built-in
`loadEnvFile`; existing environment variables take precedence. The application
TypeScript configuration includes `src`; the CLI configuration is outside that root.

`db:generate` writes the ESM TypeScript client to `src/generated/prisma`, ignored
by Git, ESLint, and Prettier. Run it after dependency installation and model changes.
`db:introspect` reads the database and updates `prisma/schema.prisma`; review its
diff before keeping changes. Neither command changes database tables.

Models preserve snake_case database names, database-generated UUIDs, timestamptz(6),
foreign key actions, and the business lookup index. All four CHECK constraints
are explicitly included in baseline SQL because Prisma schema cannot fully express them.

See [migration documentation](prisma/migrations/README.md) for baseline adoption,
future migrations, transaction behavior, and integration tests.

## Public business directory and profiles

`GET /api/businesses` returns `{ businesses: [{ id, name }] }` in ascending
name and ID order. It includes businesses with no services.

`GET /api/businesses/:businessId` returns `{ business: { name, publicPhone } }`.
The contact is a dedicated public business number. The endpoint does not read
booking contacts or dashboard credentials. A missing business returns `404`.

The `businesses.public_phone` column is nullable. To show a phone number on a
business's booking page, set it for that business ID. Use the business's
authorized public number with a leading `+` and 7 to 15 digits.

```sql
UPDATE businesses
SET public_phone = '+12025550123'
WHERE id = '<business UUID>';
```

Replace both example values before running the update. Staff confirm requests
in the dashboard and contact the customer using the phone number on the booking.

## Specialists

The managed roster is available at `/api/businesses/:businessId/manage/specialists`.
All operations require a Bearer token scoped to the business.

- `GET` returns `{ specialists }` with each specialist's ID, name, and active
  status. Active specialists come first, then rows are ordered by name and ID.
- `POST` takes `{ name }` and returns `201 { specialist }`. The trimmed name
  must contain 1 to 100 characters and no control characters. New specialists
  are active and start without service assignments or working periods.
- `PATCH /:specialistId` accepts `{ name }` to rename or `{ isActive: false }`
  to deactivate, and returns `204`. Each command updates only the field it
  changes. An ID outside the managed business returns `404`.

Deactivation retains the specialist row, service assignments, schedules, and
existing bookings. Public specialist selection and new booking requests require
an active specialist. Dashboard records use the current specialist name.

The database also contains Specialist and SpecialistService models. Specialists
belong to a business; explicit service assignments support many-to-many relations.
Composite foreign keys prevent cross-business assignments, and a composite primary
key prevents duplicates. Names must be nonblank; active defaults to true. Referenced
specialists/services cannot be deleted while assignments exist. See the migration
documentation for key/index details. A public specialist endpoint is available for
a selected service (see below). Specialist selection UI is not implemented yet;
the explicit demo seed includes specialists and service assignments.

## Weekly specialist working periods

`GET /api/businesses/:businessId/schedule` uses the same Bearer token and
business scope as the business bookings endpoints. It returns
`{ specialists, schedule }`. Specialists from that business are ordered by
active status (active first), name, and ID. The optional `specialistId` query
parameter selects a specialist. The default is the first specialist in the list.
The schedule includes the business time zone and working periods ordered by
weekday and start minute. If the list is empty or the requested specialist is
outside the managed business or missing, `schedule` is `null`. A malformed or
repeated `specialistId` returns `400`.

`PUT /api/businesses/:businessId/schedule/:specialistId/:weekday` uses the
same business access and replaces one weekday's intervals in a transaction.
Send `{ periods: [{ startMinute, endMinute }] }`, or `{ periods: [] }` for a
day off. A valid update returns `204`. Invalid or overlapping hours return
`400`, an unavailable specialist returns `404`, and a competing write may
return `409`. Existing bookings are preserved.

`SpecialistWorkingPeriod` stores recurring local working intervals: `weekday`
uses ISO numbering (Monday 1 through Sunday 7), and `startMinute`/`endMinute`
are integer minutes since local midnight in `Business.timeZone`. For example,
Monday 09:00-13:00 is weekday 1, start 540, end 780. Multiple periods allow breaks;
no periods for a weekday means no working hours. End minute 1440 means the next
midnight boundary. Overnight intervals must not be represented with end <= start.

SQL checks enforce valid weekdays and `0 <= startMinute < endMinute <= 1440`.
A composite foreign key prevents cross-business specialist links. A GiST exclusion
constraint rejects overlapping periods for the same business, specialist and weekday,
including concurrent writes. Adjacent periods are allowed. Deactivation preserves
the schedule. A lookup index supports reads by business, specialist, weekday and start.

The migration installs PostgreSQL's `btree_gist` extension in `public` if absent.
The deployment role needs permission to install it, or an administrator must install
it in `public` beforehand. CHECK and exclusion constraints are maintained in SQL;
Prisma's schema and migration diff do not fully describe these rules.

The explicit demo seed includes weekly working periods that feed the availability
endpoint. Apply the reviewed migration explicitly with `db:migrate`;
API startup does not apply it. See the migration README for verification details.

## Local start candidates

`src/availability/local-starts.ts` generates candidate start minutes for a single
local day. Each candidate fits the full service duration inside one working period;
the default 15-minute grid is anchored to each period's start. Results are sorted
without mutating the input. Invalid or overlapping intervals are rejected. Adjacent
periods remain separate, so candidates do not span their boundary.

These are intermediate wall-clock candidates, not available appointment instants.
The helper itself does not resolve timezones/DST, remove past times or subtract
bookings. The schedule-slot calculation below composes it with UTC resolution;
the availability endpoint calls that calculation.

## Local date/time to UTC

`src/availability/local-time.ts` exports `resolveLocalTime(date, minute, timeZone)`.
It accepts a strict, valid ISO date (`YYYY-MM-DD`, year 0001-9999), integer minute
0-1440 and a runtime-validated named IANA timezone. Minute 1440 is next local
midnight, not a fixed 24-hour UTC addition. UTC and recognized IANA aliases are
accepted; numeric offsets and whitespace-padded identifiers are rejected.

The helper imports the pinned `@js-temporal/polyfill` package because the project's
Node.js 24 runtime does not expose Temporal. It does not patch globals. Conversion
uses explicit business timezone rules, never the server's default timezone. Rules
come from the runtime's timezone data, which should be kept current with Node/ICU.

Results use `LocalTimeStatus` from `src/enums/local-time-status.enum.ts`:

| Status        | Data                     | Meaning                                        |
| ------------- | ------------------------ | ---------------------------------------------- |
| `unique`      | `utc`                    | Exactly one matching UTC instant               |
| `ambiguous`   | `earlierUtc`, `laterUtc` | A repeated clock time has two UTC instants     |
| `nonexistent` | No instant               | The clock time was skipped by an offset change |

The resolver compares Temporal's earlier/later interpretations and round-trips
them to the requested clock time. Gaps are not silently shifted; folds are not
silently resolved. Invalid inputs throw RangeError. The helper describes ambiguity;
the schedule-slot calculation below explicitly decides which instants to offer and
how to handle working-period boundaries. The resolver itself selects no policy.

Tests cover winter/summer offsets, Warsaw gaps/folds, Lord Howe half-hour changes,
Apia's skipped date, leap dates, year boundaries and 23/25-hour local days. The
resolver is used by schedule-slot generation. Service duration is added as
elapsed minutes to a resolved instant;
converting a separate local end time is not sufficient across offset changes.

## Schedule slots for a date

`src/availability/schedule-slots.ts` exports `generateScheduleSlots` with explicit
date, business timezone, one specialist's weekly periods, service duration, optional
start step (default 15 minutes), and `now` as an exact instant with an offset or Z.
The function is pure: it reads no clock or database and does not mutate its inputs.
The caller must scope the schedule and validate business/service/specialist relations.

The calculation validates inputs, selects the ISO weekday, resolves each selected
period's opening/closing to UTC, generates its local start grid, and resolves each
start. Nonexistent starts are omitted; ambiguous starts yield both distinct UTC
instants. If a period boundary is nonexistent or ambiguous, that whole period is
omitted and `unresolvedPeriodCount` is incremented. This conservative rule avoids
guessing working hours. Other valid periods on the day are still processed.

The local grid uses a one-minute minimum fit only to enumerate starts before the
closing boundary. Actual service-duration fit is checked after UTC conversion:
`endsAt = startsAt + durationMinutes` in elapsed time. This is essential on short
and long DST days; local `start + duration` is not a correct final fit check.
Starts at or before `now` are omitted. Each slot must fit entirely in one resolved
working period; adjacent periods are not merged. Results contain UTC `startsAt` and
`endsAt` strings and are sorted by their actual instants, including repeated hours.

The calculator produces schedule candidates. The GET endpoint filters active
bookings separately. The caller supplies the effective hours for the date. Tests exercise demo lunch/weekend
rules, invalid inputs, past starts, next midnight, DST gaps/folds, elapsed duration,
uncertain boundaries, and preservation of input arrays.

## Public availability endpoint

`GET /api/businesses/:businessId/services/:serviceId/specialists/:specialistId/availability?date=YYYY-MM-DD`
treats the date as a calendar day in the business time zone. A successful response
contains `date`, `timeZone`, `slots` (UTC `startsAt` and `endsAt`), and
`unresolvedPeriodCount` (working periods skipped because a boundary could not be
resolved uniquely). A valid request with no available slots returns
`200` with an empty array.

Use `month=YYYY-MM` in place of `date` to return `month`, business-local `today`,
and `days` containing each date and its count of available starts. Use
`month=current` for the business's current month. The monthly calculation loads
the schedule, date overrides, and active booking intervals for the requested
window in batches and applies the same slot rules as the daily response.

The endpoint validates IDs and the calendar date before database access. Missing,
repeated or invalid dates and months return `400 INVALID_DATE`. Malformed UUIDs return
`400 INVALID_BUSINESS_ID`, `INVALID_SERVICE_ID` or `INVALID_SPECIALIST_ID`.
An absent business returns `404 BUSINESS_NOT_FOUND`. An absent, inactive or
out-of-scope service returns `404 SERVICE_NOT_FOUND`. An absent, inactive or
unassigned specialist returns `404 SPECIALIST_NOT_FOUND`. Unexpected failures
use the standard `500 INTERNAL_SERVER_ERROR`.

The repository scopes the query to the business and active service, follows the
active specialist's assignment, and reads only working periods for the requested
weekday. The route passes those inputs and the current instant to the slot calculator.
The GET endpoint removes every slot whose UTC interval overlaps an active
booking for the same business and specialist, including bookings for other
services and bookings that started on an earlier day. Cancellation releases
the interval. Both slot and booking ranges are half-open, so a slot can begin
when a booking ends or end when one begins. The booking POST still checks
conflicts atomically at insert time because availability can change after a GET.
The GET uses one Prisma `findMany` to read active booking bounds across the slot
window and compares each candidate interval in TypeScript. The booking POST
stores server-generated slot boundaries, which are representable by JavaScript
`Date` without losing precision.

## Booking storage

The Prisma `Booking` model stores start and end instants as `timestamptz`. Each
booking keeps its own end instant when the service duration changes. Two composite
foreign keys require the specialist and service to belong to the booking's business.
The booking references those records directly so removing a service assignment can
preserve booking history.

An active booking has `cancelledAt = null`. PostgreSQL rejects overlapping active
intervals for the same specialist, including bookings for different services and
concurrent writes. Adjacent intervals are allowed. Setting `cancelledAt` releases
the interval while retaining the row. A conflict raises SQLSTATE `23P01`.
See the [booking migration notes](prisma/migrations/README.md#bookings) for the constraint.

## Create a booking

The public booking endpoint allows up to four valid submissions per normalized
phone number and business within a rolling 15-minute window. A separate cap of
40 submissions per Express process per 15 minutes limits repeated submissions
that rotate phone numbers or business IDs. Attempts count after input validation
and before checking availability, including attempts against an unavailable slot.
Excess requests receive `429 BOOKING_RATE_LIMITED` with `Retry-After` in seconds.
The authenticated staff booking endpoint has a separate path and is unaffected
by the public quota.

The limiter is in memory and resets on process restart. The pilot runs one
Express process. For multiple processes, use shared counters or enforce the
quota at a shared ingress. The quota slows abuse and does not verify ownership
of a phone number.

`POST /api/businesses/:businessId/services/:serviceId/specialists/:specialistId/bookings`
accepts a JSON object with `date` (a `YYYY-MM-DD` business calendar day),
`startsAt` (a UTC timestamp ending in `Z`), and the required strings
`customerName` and `customerPhone`. The name is trimmed and must contain 1–100
characters, including at least one letter and no numbers or control characters.
The phone allows spaces, parentheses,
periods and hyphens as separators and is stored as 7–15 digits with an optional
leading plus. Send the selected slot's start from
the availability response. The server recomputes slots using the current active
assignment, schedule, service duration, business time zone, and current time,
then takes both stored endpoints from the matching slot. Extra fields such as
`endsAt` are ignored.

Without an Authorization header the request creates a guest booking. With
`Authorization: Bearer <customer token>`, Express links the request to the
verified customer. Invalid, expired and owner credentials return 401.
The submitted name and phone are stored for the visit. Neither a matching
phone nor a submitted `customerId` establishes ownership. Staff-created
bookings and previous guest requests remain unlinked.

- `201` returns `{ booking: { id, businessId, serviceId, specialistId, startsAt, endsAt } }`
  with UTC timestamps. The booking is pending staff approval and reserves the slot.
- `400` covers invalid IDs, body, date, or timestamp. Missing or invalid contact
  fields return `INVALID_CUSTOMER_NAME` or `INVALID_CUSTOMER_PHONE`.
- `404` covers a missing business, unavailable service, or unavailable assignment.
- `409 SLOT_UNAVAILABLE` means that the requested start is no longer offered
  for that date, including past starts and starts outside the schedule.
- `409 BOOKING_CONFLICT` means that an active booking overlaps that interval.

The repository writes through Prisma `booking.create`. PostgreSQL enforces
`bookings_no_active_overlap`, the booking table's exclusion constraint.
Prisma reports this violation as `P2039` with PostgreSQL SQLSTATE `23P01` in the
driver adapter metadata. The repository maps that combination to
`BOOKING_CONFLICT`. Other database failures use the standard error handler.
This public endpoint creates bookings against the public catalogue.
Contact details are stored on the booking and omitted from the public response.

## Business booking list

### Create a confirmed booking

`POST /api/businesses/:businessId/bookings` requires the managed business
Bearer token. The JSON body contains `serviceId`, `specialistId`, `date`,
`startsAt`, `customerName`, and `customerPhone`. The endpoint uses the same
contact and slot validation as public booking creation. It returns
`201 { booking }` for a confirmed booking or `409` when the selected slot is
unavailable or conflicts with another booking.

The server sets `approvedAt` in the same insert that reserves the slot. The
public endpoint leaves it unset, so public requests still require review.
Both flows use the existing PostgreSQL constraint for overlapping bookings.

### Reschedule a confirmed booking

`GET /api/businesses/:businessId/bookings/:bookingId/reschedule?date=YYYY-MM-DD`
returns available times for an upcoming confirmed booking. It uses the booking's
original duration and ignores its own interval when checking overlaps.
`PATCH` on the same path accepts `{ date, startsAt, expectedStartsAt }`, where
`expectedStartsAt` is the current start displayed in the dashboard. Both
operations require the managed business token. A successful move returns
`204`. An unavailable slot or changed booking returns `409`.

The move updates both timestamps in one statement, conditional on the booking
still being confirmed, upcoming, and at its expected start. PostgreSQL rejects
overlaps with other active bookings in the same statement so the old interval
remains reserved on conflict.

### Customer accounts and sessions

- `POST /api/customers/register` accepts `{ email, password, name, phone }` and
  creates an account and its first session atomically (201). Duplicate customer
  emails return 409. Name and phone follow the guest booking contact rules.
- `POST /api/customers/login` accepts `{ email, password }` (200). Both routes
  trim and lowercase email, require a 12–128 character password, and return
  `{ token, expiresAt }`. Invalid input returns 400. Incorrect credentials return 401.
- Send `Authorization: Bearer <token>` to `GET /api/customers/session` for
  `{ customer: { id, name, email, phone } }` or 401. Sessions expire after seven
  days. `DELETE /api/customers/session` revokes only the supplied session (204).
- Customer and owner accounts can share an email. Their tokens and quotas are
  independent. Per router instance, login and registration share a fixed
  15-minute window of 12 valid submissions per normalized email and 120 total,
  with at most four concurrent attempts. Excess requests return 429 with
  `Retry-After`. Counters reset on restart.

### Customer bookings

Send the customer bearer token on both routes. Missing, invalid, expired or owner
credentials return 401. Responses use `Cache-Control: no-store`. The session alone
determines ownership across businesses. Guest and staff-created bookings stay private
even when the phone matches.

- `GET /api/customers/bookings` returns `{ asOf, bookings, nextCursor }`. The default
  `bookingPeriod=upcoming` lists future starts, earliest first. Use
  `bookingPeriod=history` for starts at or before `asOf`, newest first. Both
  include cancelled bookings. Ties use booking ID in the same direction.
  Pages contain up to 20 results. Pass `cursor=<nextCursor>` with the same period
  until `nextCursor` is null. Unknown or unowned cursors return an empty page.
  Invalid periods and malformed cursors return 400.
- Each summary contains `id`, UTC `startsAt` and `endsAt`, nullable `approvedAt`
  and `cancelledAt`, plus `business`, `service` and `specialist` with IDs and names.
  Business also includes `timeZone` and nullable `publicPhone`.
- `GET /api/customers/bookings/:bookingId` returns `{ asOf, booking }` with the
  summary, `createdAt`, and the visit's stored `customerName` and `customerPhone`.
  Malformed IDs return 400. Missing and unowned bookings both return 404.

### Owner accounts and sessions

- `POST /api/owners/register` and `POST /api/owners/login` take
  `{ email, password }` and issue a session token with a seven-day expiry.
  Email is normalized to lowercase and passwords are stored as salted scrypt hashes.
- `GET /api/owners/session` returns the signed-in owner's business summary or
  `{ business: null }`. `DELETE /api/owners/session` revokes that token.
- `POST /api/owners/business` takes `{ name, timeZone }` and creates the
  owner's business. A second business for the same owner returns `409`.

Pass the session token as `Authorization: Bearer <token>` for session operations,
business creation, and management routes. Express verifies the token's expiry
and checks business ownership. The database stores a hash of the token.

### List and manage bookings

`GET /api/businesses/:businessId/bookings` requires an
`Authorization: Bearer <token>` header. Use an owner session token. Existing
API callers can still use the optional legacy business token configured by
`BOOKIFY_MANAGED_BUSINESS_ID` and `BOOKIFY_BUSINESS_BOOKINGS_TOKEN`. Missing or
invalid credentials return `401`. A valid token used with another business ID
returns `403`.

The response is `200 { timeZone, asOf, bookings: [...], nextCursor }`.
`timeZone` is the stored business time zone and `asOf` is the UTC instant used
to evaluate the view and determine whether an appointment has started. Results
are sorted by start time and then ID. The API returns at most 50 bookings per page. Send
`bookingStatus=confirmed` for approved appointments without a cancellation,
or `bookingStatus=rejected` for requests closed before approval. Use
`bookingStatus=pending` for requests with both timestamps unset. Omit the filter
or use `bookingStatus=all` for every status. Add `specialistId=<uuid>` to
filter within the managed business. Use `cursor=<nextCursor>` with the same
period and filters to continue from the last booking on the previous page. A null
`nextCursor` marks the final page. Invalid query values return `400`.
Each booking includes its ID, UTC start and end, nullable `approvedAt` and
`cancelledAt` timestamps, customer name and phone, and the IDs and names of its
service and specialist. Future
cancelled bookings are included with `cancelledAt`; legacy contacts may be null.
An empty list returns `200`. Responses use `Cache-Control: no-store`.
The default period is `bookingPeriod=upcoming`, which selects future starts.
Use `bookingPeriod=history` for bookings that have already started, newest first.
Use `bookingPeriod=today` for bookings starting on the current day in the
stored business time zone. The query includes the first instant of the local
day and excludes the first instant of the next local day. Computing both
boundaries as calendar dates accounts for clock changes. The query can use the
existing business, start time, and ID index or the business, specialist, and
start time index.

The protected `PATCH /api/businesses/:businessId/bookings/:bookingId/{action}`
endpoints use the same credentials and apply to upcoming bookings for the managed
business.

- `approve` sets `approvedAt` on a pending booking and keeps the slot reserved.
- `reject` sets `cancelledAt` on a pending booking and releases the slot.
- `cancel` sets `cancelledAt` on a confirmed booking and releases the slot.
  Repeating cancellation of a still-upcoming cancelled booking succeeds.

Each transition checks the expected state in the same database statement that
saves the decision. Success returns `204`, invalid booking IDs return `400`,
and missing, past, and foreign bookings return `404`. A decision incompatible
with the current state returns `409 BOOKING_STATE_CONFLICT`.

## Demonstration data

After migrations and client generation, populate the local development database:

```sh
pnpm -C backend db:seed
```

Prisma's `migrations.seed` configuration runs `src/seed.ts`, which uses the shared
Prisma Client, calls `seedDemoData` from `src/demo-data.ts`, and closes database
resources. Seeding is explicit; API startup and migration deployment do not run it.

The demo business is **Bookify Demo Studio**, time zone **Europe/Warsaw**, with ID
`10000000-0000-4000-8000-000000000001`. The small dataset does not limit how many
businesses the application can support.

| Service       | Duration (minutes) | Active |
| ------------- | ------------------ | ------ |
| Haircut       | 30                 | Yes    |
| Beard trim    | 15                 | Yes    |
| Hair coloring | 90                 | No     |

The demo also includes two active specialists and three assignments:

| Specialist | UUID                                 | Assigned services   |
| ---------- | ------------------------------------ | ------------------- |
| Alice      | 30000000-0000-4000-8000-000000000001 | Haircut, Beard trim |
| Alex       | 30000000-0000-4000-8000-000000000002 | Haircut             |

Inactive Hair coloring remains unassigned. This demonstrates both directions of
the many-to-many relation without defining a limit on specialists or assignments.

The seed includes 15 weekly working periods in Europe/Warsaw local time:

| Specialist | Days          | Working hours               |
| ---------- | ------------- | --------------------------- |
| Alice      | Monday-Friday | 09:00-13:00 and 14:00-18:00 |
| Alex       | Monday-Friday | 10:00-16:00                 |

No weekend periods are seeded. Alice's midday gap demonstrates a break. Each period
has a stable UUID derived from weekday and period number, and is upserted by that ID.
Repeated runs restore its specialist, weekday and minute bounds while preserving
creation time; missing periods are recreated. Extra manual periods and unrelated
schedules are retained. A conflicting manual interval causes the entire seed to
roll back instead of deleting the manual period. These are demo hours, not product limits.

Each demo record has a stable UUID. Upserts identify records by that UUID, so
renaming one does not create a duplicate on the next seed. Repeated runs restore
the defined demo names, time zone, durations, business links, and active flags.
Specialist names and active flags are restored too. Assignments are upserted by
the composite key (businessId, specialistId, serviceId); existing assignments have
an empty update payload, preserving their creation timestamps. Missing required
assignments are recreated. Additional manual assignments are retained.
Creation timestamps of existing records are preserved. Only those fixed demo IDs are updated; other
records are not removed or modified. Run this against a development database;
manual edits to these demo records are deliberately overwritten on the next run.
The script does not prune records removed from its dataset definition.

All upserts share one Prisma transaction, ordered business, services, specialists,
assignments, then working periods. A failure at any stage rolls back that run's changes. Apply all
migrations before seeding.
Logs omit driver error details and row values. Schema defaults still generate IDs
for normal inserts; fixed seed IDs require no migration. Bookings and contact data
are not seeded; their models do not exist yet.

Integration tests verify repeatability, preservation of unrelated records and
creation times, restoration of missing assignments, preservation of additional assignments, and
working-period restoration and rollback on late schedule failures or manual overlaps,
and rollback when a service or later assignment insert fails. Tests use isolated
temporary schemas and never seed the application tables.

## Express application and HTTP server

- `src/app.ts` exports `createApp(database)`, which creates an Express application
  using the supplied Prisma Client. It registers JSON parsing, routes, and fallback
  handlers. Importing it does not construct a database client or open a network port.
  Tests supply a Prisma Client connected to an isolated schema.
- `src/main.ts` is the process entry point. It calls `createApp(prisma)` and
  passes the resulting application to `createServer`. It verifies the database connection before calling
  `server.listen(config.port)`, and owns shutdown of both the HTTP server and pool.
  `src/config.ts` reads and validates the port and database URL.

Request flow:

```text
Client â†’ HTTP server â†’ JSON parser â†’ Route handler â†’ Response to client
                                  â†’ Not-found handler (no matching route)
                     â†’ Error handler (parsing or request processing fails)
```

This separation allows future tests to import the application without
automatically starting a server on a fixed port. Startup and shutdown logic
belongs in the entry point.

### Why import `./app.js` when the source file is `app.ts`?

The backend uses `"type": "module"` and TypeScript's `module: "nodeNext"` setting.
Relative imports use the emitted JavaScript file extension: `app.ts` compiles to
`app.js`, so Node.js can resolve the module after compilation. TypeScript resolves
the corresponding `.ts` source file during type checking, and `tsx` supports this
import when running the source code directly.

## Date-specific schedule overrides

`/api/businesses/:businessId/schedule/:specialistId/overrides/:date` uses the
same business credentials and specialist ownership checks as weekly schedule
management. The date is an ISO calendar day (`YYYY-MM-DD`) in the business time
zone, and working periods use minutes from local midnight.

- `GET` returns `{ date, override: null }` when the weekly schedule applies, or
  `{ date, override: { periods: [...] } }` when an override exists.
- `PUT` replaces all override periods with `{ periods: [{ startMinute, endMinute }] }`.
  Send `{ periods: [] }` to mark the date as a day off. Success returns `204`.
- `DELETE` restores the weekly schedule for that date and returns `204`. Deleting an
  absent override for an existing specialist also succeeds.

Public availability and booking creation use the override when one exists.
Other dates use their own effective hours. Changes preserve existing bookings.

## Business service catalogue

The dashboard uses `GET /api/businesses/:businessId/manage/services`, protected
by the business Bearer token and business scope. It returns all services with
their ID, name, duration, active status, and assigned specialists. Assigned
specialists include their ID, name, and active status.

`POST /api/businesses/:businessId/manage/services` creates an active service.
Send `{ name, durationMinutes, specialistIds }` with at least one distinct active
specialist from the managed business. The service and its assignments are
saved together and a successful request returns `201 { service: { id } }`.

`PUT /api/businesses/:businessId/manage/services/:serviceId` uses the same
access checks and updates the service name, duration in whole minutes, active
status, and optionally its assigned specialists. Send
`{ name, durationMinutes, isActive, specialistIds? }`. Providing distinct
specialist IDs replaces the assignments in the same transaction as the service
update. Omit `specialistIds` to keep the assignments, or send `[]` to clear
them. New assignments require active specialists from the managed business.
An already assigned inactive specialist can be kept or removed. A successful
update returns `204`. New availability and bookings use the updated duration and
assignments. Existing booking rows are preserved.

## Public service catalogue

`GET /api/businesses/:businessId/services` lists active services for a business.
This is a public customer-facing catalogue endpoint; it grants no management access.
Future administrative endpoints must enforce authentication and business authorization.

From PowerShell with the backend running and demo data seeded:

```powershell
Invoke-RestMethod http://localhost:4000/api/businesses/10000000-0000-4000-8000-000000000001/services | ConvertTo-Json -Depth 4
```

The JSON envelope is `{ "services": [...] }`. Each entry contains only `id`,
`name`, and `durationMinutes`. Services are ordered by database name ascending,
then UUID ascending for ties. Demo data returns Beard trim (15 minutes), then
Haircut (30 minutes); inactive Hair coloring is excluded. Query parameters do
not enable inactive records. There is no pagination in this initial endpoint.

| Result                                     | HTTP status | Body                               |
| ------------------------------------------ | ----------- | ---------------------------------- |
| Business has active services               | 200         | `{ "services": [...] }`            |
| Business exists but has no active services | 200         | `{ "services": [] }`               |
| Noncanonical/malformed UUID                | 400         | Error code `INVALID_BUSINESS_ID`   |
| Valid UUID, business does not exist        | 404         | Error code `BUSINESS_NOT_FOUND`    |
| Unexpected query failure                   | 500         | Error code `INTERNAL_SERVER_ERROR` |

Canonical UUIDs contain five hexadecimal groups (8-4-4-4-12); either case is
accepted without limiting UUID versions. Runtime validation occurs before the
query: a TypeScript string alone cannot validate an HTTP parameter.

`src/services/services.routes.ts` handles HTTP validation and status codes.
`src/services/services.repository.ts` performs the Prisma lookup and selects only
public fields from active services belonging to the specified business. It returns
null for a missing business and an array (possibly empty) for an existing one.
Express 5 forwards rejected async handlers to the final error middleware.
The endpoint does not change bookings, availability, or any database rows.

Integration tests use a temporary schema and real HTTP requests to check filtering,
business scoping, stable ordering, empty lists, UUID validation, missing businesses,
and generic error responses/logs after a real database query failure.

## Public specialists for a service

`GET /api/businesses/:businessId/services/:serviceId/specialists` returns
`{ "specialists": [{ "id": "...", "name": "..." }] }`.
Only active specialists assigned to the requested active service within the
requested business are included. Results are ordered by specialist name ascending,
then UUID ascending for ties. Query parameters cannot enable inactive records.
There is no pagination in this initial endpoint.

| Result                                             | HTTP status | Error code or body         |
| -------------------------------------------------- | ----------- | -------------------------- |
| Active service with matching specialists           | 200         | `{ "specialists": [...] }` |
| Active service with no active assigned specialists | 200         | `{ "specialists": [] }`    |
| Malformed business UUID                            | 400         | `INVALID_BUSINESS_ID`      |
| Malformed service UUID                             | 400         | `INVALID_SERVICE_ID`       |
| Missing business                                   | 404         | `BUSINESS_NOT_FOUND`       |
| Missing, inactive, or other-business service       | 404         | `SERVICE_NOT_FOUND`        |
| Unexpected query failure                           | 500         | `INTERNAL_SERVER_ERROR`    |

Both UUIDs are validated before database access, business UUID first. Validation
accepts the same canonical format as the services endpoint, including uppercase.
After validation, a missing business takes precedence over a missing service.
Errors use the existing `{ "error": { "code": "...", "message": "..." } }` format.

For the seeded Haircut service:

```powershell
Invoke-RestMethod http://localhost:4000/api/businesses/10000000-0000-4000-8000-000000000001/services/20000000-0000-4000-8000-000000000001/specialists | ConvertTo-Json -Depth 4
```

The seed defines Alex and Alice for Haircut, in that response order, and Alice
for Beard trim. These assignments describe who provides a service; they do not
establish working hours or available appointment times. This public read endpoint
grants no management access and changes no database rows.

`src/specialists/specialists.repository.ts` queries the business and its matching
active service, then filters assignments by active specialist and selects public
fields. Its tagged result distinguishes a missing business, a missing service,
and a successful list. `src/specialists/specialists.routes.ts` maps those outcomes
to HTTP responses. Both catalogue routes use `src/validation/uuid.ts`.

Repository outcomes use the `ServiceSpecialistsStatus` enum in
`src/enums/service-specialists-status.enum.ts`. Public error codes use `ApiErrorCode` in
`src/enums/api-error-code.enum.ts` across routes and fallback middleware. Their string
values preserve the JSON contract. Repository outcomes carry no HTTP status codes;
routes remain responsible for mapping them to HTTP responses.

Real HTTP/database integration tests use an isolated schema to cover scoping,
assignments, active flags, deactivation, public fields, ordering, empty results,
UUID validation, missing resources, and generic database failures.

## JSON requests and error handling

`express.json({ limit: '100kb' })` parses requests with a JSON content type before
route handlers run. Parsed data is available as `req.body`; it is still untrusted
input. Parsing JSON does not validate required fields or enforce booking rules.
Other content types are not parsed by this middleware.

Middleware runs in registration order. Normal middleware uses `next()` to continue
processing. `next(error)` skips normal handlers and forwards the error to an error
handler. Express 5 also forwards errors thrown by route handlers and rejected
promises returned by async route handlers.

After all routes, `notFound` returns a JSON `404` for unmatched requests. A missing
route does not automatically throw an error in Express, so it needs its own handler.
The final `errorHandler` uses four arguments `(error, req, res, next)`; Express uses
this signature to distinguish error handlers from ordinary middleware.

Errors use a consistent response structure:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Route not found."
  }
}
```

| Status | Code                     | Meaning                                            |
| ------ | ------------------------ | -------------------------------------------------- |
| 400    | `INVALID_JSON`           | The JSON parser rejected the body                  |
| 404    | `NOT_FOUND`              | No route matched the request                       |
| 413    | `PAYLOAD_TOO_LARGE`      | The body exceeds the 100kb parsing limit           |
| 415    | `UNSUPPORTED_MEDIA_TYPE` | The JSON parser does not support the body encoding |
| 500    | `INTERNAL_SERVER_ERROR`  | An unexpected request processing error occurred    |

Malformed JSON is rejected before route matching, so it can produce `400` even
when sent to an unknown route. The parser accepts JSON objects and arrays by
default; standalone primitives are rejected. Unexpected request failures produce a generic log message and response, without
Prisma/driver details, SQL parameters, or stack traces that may contain row values. If a response
has already started, the error is forwarded to Express's default error handler.

To check a missing route and malformed JSON from PowerShell (using curl.exe):

```powershell
curl.exe -i http://localhost:4000/api/missing
'{"name":' | curl.exe -i -X POST http://localhost:4000/api/missing -H 'Content-Type: application/json' --data-binary '@-'
```

Expect `404` with `NOT_FOUND` for the first request and `400` with `INVALID_JSON`
for the second.

## Verification

```sh
pnpm -C backend lint
pnpm -C backend exec tsc --noEmit
pnpm -C backend test
```

After starting the server, send `GET http://localhost:4000/api/health`, for example
using PowerShell:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

Expect HTTP `200` with JSON `{ "ok": true }`.
This endpoint checks that the HTTP server responds. The database is verified at
startup, not on every health request; a later database outage does not necessarily
make this endpoint fail. Apply migrations explicitly before using application tables.

The test command runs database integration tests using Node.js's built-in test
runner. PostgreSQL must be available and `DATABASE_URL` must be configured. Tests
use temporary schemas to run the real Prisma CLI and verify deployment, baselining,
and table constraints without changing application tables. A role with CREATE SCHEMA
permission is required. Interrupted tests may leave a bookify*test*\* schema behind.

Server integration tests also start a child process to verify the health endpoint,
Prisma startup failure, HTTP port conflicts, and graceful resource cleanup. On
Windows, OS SIGTERM forcibly terminates a process, so a test-only IPC fixture emits
the signal event to exercise the same application handler portably. This does not
verify OS signal delivery on every platform. Production code has no test IPC API.
