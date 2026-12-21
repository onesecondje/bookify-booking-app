# Bookify

**English** | [Українська](README.uk.md)

A Booksy-style application for booking service appointments.

## Current features

- The home page lists every business, including demo businesses and businesses
  with no services yet. Each entry opens that business's booking page.

- Customers can register, sign in, view their contact details at `/account`,
  and sign out. Signing in from a booking page preserves the current selection.
  Signed-in requests link to the customer account. Customers can edit prefilled
  contacts for each visit or book as guests while signed out.

- Owners register with email and password, create a business, and manage it in
  their own dashboard. Each business gets a public booking link for guests.

- The public page shows the business name and its public phone when configured.
  Customers are told that the business will call to confirm their request.

- Guests choose a service, an assigned specialist, and an available time, then
  submit their name and phone number with a booking request.
- Availability uses weekly schedules, date-specific overrides in the business
  time zone, and existing bookings. PostgreSQL prevents overlapping active bookings for
  the same specialist, including concurrent requests.
- The protected `/business` dashboard lets staff approve or reject requests,
  cancel confirmed bookings, edit weekly hours and date-specific overrides, and
  create or edit services. Staff choose the assigned specialists when creating
  or editing a service.
- The dashboard lets staff add specialists, rename them, and deactivate them
  while retaining their existing bookings and schedules.
- Staff can view today's bookings, upcoming bookings, or booking history in the
  business time zone and filter the list by specialist and status.
- Staff can create confirmed bookings for clients who contact the business directly.
- Staff can reschedule upcoming confirmed bookings while retaining the original
  appointment if the new time is unavailable.

## Project structure

- `frontend/`: Next.js and React booking flow and business dashboard. See [frontend documentation](frontend/README.md).
- `backend/`: Express and TypeScript API. See [backend documentation](backend/README.md).
- `compose.yaml`: local PostgreSQL development environment.

PostgreSQL runs in Docker. The frontend and backend run directly on the host.
The backend connects to PostgreSQL using Prisma Client with a shared `pg` pool,
checks the connection before accepting HTTP requests, and closes the pool
during graceful shutdown.

## Requirements

- Node.js 24 or newer and pnpm for the applications.
- Docker Desktop with a running Linux container engine and Docker Compose.

## Start the database

Run commands from the repository root. On first setup, create a local configuration
file in PowerShell:

```powershell
Copy-Item .env.example .env
```

Do not overwrite an existing `.env`. Edit its values as needed. The example
password is for local development only. The actual `.env` file is ignored by Git.

```sh
docker compose config --quiet
docker compose up -d --wait postgres
docker compose ps
```

The first startup downloads the official `postgres:18` image and initializes the
database. `--wait` waits for the health check to succeed. The port is published on
`127.0.0.1` so the database is accessible from this computer only.

Default connection settings:

| Setting  | Value                                     |
| -------- | ----------------------------------------- |
| Host     | `127.0.0.1`                               |
| Port     | `5432` (or `POSTGRES_PORT` from `.env`)   |
| Database | `bookify` (or `POSTGRES_DB`)              |
| User     | `bookify` (or `POSTGRES_USER`)            |
| Password | `POSTGRES_PASSWORD` from the local `.env` |

These settings are for local development. The image creates its initial user with
administrative privileges; a production application should use a dedicated role
with only the permissions it needs.

## Verify the database

Run a SQL query using the `psql` client already included in the container:

```sh
docker compose exec postgres psql -U bookify -d bookify -c 'SELECT current_database(), current_user, 1 AS connection_check;'
```

To open an interactive SQL session:

```sh
docker compose exec postgres psql -U bookify -d bookify
```

These commands use the default database and user names; adjust `-U` and `-d` if
you changed them in `.env`. Exit `psql` with `\q`. Check readiness and logs with:

```sh
docker compose ps
docker compose logs --tail=50 postgres
```

The health check uses `pg_isready` to check whether PostgreSQL accepts connections.
It does not verify the application's tables or password authentication. The SQL
commands above run inside the container using a local socket; host connections
use TCP and password authentication.

## Back up and verify PostgreSQL

With the Compose PostgreSQL service running, run from the repository root in PowerShell:

```powershell
$archive = powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\postgres-backup.ps1
if ($LASTEXITCODE -eq 0) {
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\postgres-backup.ps1 -VerifyArchive $archive
}
```

The first command uses `pg_dump` to take a consistent logical snapshot and
writes a timestamped custom-format archive to the Git-ignored `backups/`
directory on the host. Pass `-BackupDirectory` to write to another location.
Keep an encrypted copy on separate storage for the pilot. The archive contains
customer contacts and must be kept private. It contains the database schema
and data at the time of the snapshot. Cluster roles and runtime configuration
must be provisioned separately.

The execution policy argument applies only to each PowerShell process started
for this script.

Verification uses `pg_restore` inside a newly created database. Restore runs in
one transaction. The script reads counts from the application tables, checks
Prisma migration history and the booking overlap constraint, then removes the
temporary database. It restores without replaying object owners or grants.
Only verify archives you trust. The commands are run on demand.

## Containers and persistent data

The image is the PostgreSQL software template. A container is its running instance.
The named volume `postgres_data` holds database files independently of the container.
For PostgreSQL 18, the volume mounts at `/var/lib/postgresql`.

```sh
docker compose stop postgres
docker compose start postgres
```

To remove the project containers and network while retaining database data:

```sh
docker compose down
```

Run `docker compose up -d --wait postgres` to recreate the container with the same
data. `docker compose down --volumes` also deletes the database volume and its data;
do not use it for routine shutdown.

The image's `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` settings initialize
an empty data directory only. Changing `.env` after initialization does not rename
an existing database, change its roles, or reset its password.

## Environment files

- Root `.env`: configuration read by Docker Compose.
- `backend/.env`: configuration loaded by the backend development command.
- `frontend/.env.local`: optional server-side configuration read by Next.js.

They are separate files with separate consumers. Compose reads the root `.env`
for variable substitution; the service's `environment` section selects which
values enter the container. It does not pass these values to the host Node.js
process. Set `DATABASE_URL` in `backend/.env` to match the database settings in
the root `.env`. See [backend setup](backend/README.md) for the connection string
format. Visit `/business` to create an owner account and set up a business.
See [dashboard setup](frontend/README.md#business-dashboard).

## Apply the database schema

After configuring `backend/.env` and installing backend dependencies, run:

```sh
pnpm -C backend db:migrate
```

Prisma Migrate applies pending migrations for businesses, services, specialists,
service assignments, weekly working periods, and bookings. It records migration
history in `_prisma_migrations` and skips already applied migrations. Run the
command explicitly before starting the API. See the [migration documentation](backend/prisma/migrations/README.md)
for the schema and how to add future changes.

Run `pnpm -C backend db:generate` after installing backend dependencies. Existing
databases created by the previous SQL runner require the documented baseline
procedure before using Prisma deployment.

Optionally populate the development database with `pnpm -C backend db:seed`.
The demo includes one business, three services, and two specialists with weekday
working hours. See [demo data](backend/README.md#demonstration-data) for IDs and
repeat-run behavior.

## Run the applications

After starting PostgreSQL, installing dependencies for both applications, and
setting up the database, run these commands in separate terminals:

```sh
pnpm -C backend dev
pnpm -C frontend dev
```

- [Public booking page](http://localhost:3000/)
- [Business dashboard](http://localhost:3000/business)
- [Backend health endpoint](http://localhost:4000/api/health)
