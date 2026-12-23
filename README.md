# MakNovels app and backend

Node.js, Express, and PostgreSQL API for MakNovels. The backend uses JWT bearer
tokens and bcrypt password hashes, and serves the frontend from the same local
server so the app and API share one address.

## Install

1. Install Node.js 18 or newer.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Copy `.env.example` to `.env`, then set `DATABASE_URL` to your existing Neon
   connection string. For an existing deployment, preserve its current
   `JWT_SECRET` and `CONTRACT_DATA_ENCRYPTION_KEY`; rotating either can invalidate
   sessions or make already-encrypted identity details unreadable. For a brand
   new database only, generate a contract encryption key with
   `openssl rand -hex 32` and put the output in `CONTRACT_DATA_ENCRYPTION_KEY`.
4. On startup, the backend applies ordered numbered SQL migration files from
   this folder. The migrations create missing base tables without dropping
   existing data and add administrator tools, server-owned Gem wallets, reader
   libraries/progress/history/bookmarks/follows, and safe book archiving.
   Existing databases are recorded in `schema_migrations`; only unapplied
   migrations run.

Before the first startup against an existing Neon database, follow the backup
and staging steps below. Do not use placeholder `.env.example` values as real
credentials.

Do not commit `.env` or share its contents.

The default superadmins are `makasidavid955@gmail.com` and
`lwlmumuni@gmail.com`. Set `SUPER_ADMIN_EMAILS` to a comma-separated list to
replace those addresses for another deployment. Only registered accounts with
admin access can use the protected admin APIs; superadmins can grant access to
other registered accounts.

## Run

From this project folder, start the app and API together with:

```sh
npm run dev
```

Open `http://localhost:5000` for the frontend. Do not open `index.html` directly
as a `file://` URL: browser security prevents that preview from reaching the API.
The API listens on the same port; configure a different port with `PORT` in `.env`.
The generated source archive is available from
`/downloads/MakNovels-complete.zip` when the backend is running.

### Local UI preview without a database

Use `npm run preview` and open `http://localhost:8080` to view the interface
without connecting to PostgreSQL. This preview supports temporary demo signup
and sign-in so the author interface can be opened. Demo accounts are stored only
in memory and are cleared when the preview server stops. The **Open admin UI
mock (read-only)** button shows the Super Admin layout using an isolated mock
identity; it does not inspect email addresses or grant production permissions.
Admin reads return empty mock data and all data-changing API calls are blocked.
Use a separate test database and the normal backend for end-to-end testing.

`npm start` runs the same app without the development watcher. Both commands need
a valid PostgreSQL `DATABASE_URL` and `JWT_SECRET` in `.env`.

For a separately hosted static frontend, set `window.MAKNOVELS_API_URL` to the
deployed backend origin in a script before `app.js` loads. The backend must allow
the frontend's exact origin through the comma-separated `CORS_ORIGINS` setting.
Leave `CORS_ORIGINS` empty to use the local and existing MakNovels web origins.
Leave `window.MAKNOVELS_API_URL` unset when the backend serves the frontend on
the same origin.

The reader endpoints require a bearer token. Library routes are
`GET/POST /api/reader/library` and `DELETE /api/reader/library/:bookId`.
Progress routes are `GET /api/reader/progress` and
`PUT /api/reader/progress/:bookId`; history supports `GET/DELETE
/api/reader/history` and `DELETE /api/reader/history/:bookId`. Bookmarks support
`GET/POST /api/reader/bookmarks` and `PUT/DELETE
/api/reader/bookmarks/:bookmarkId`. Following authors uses
`/api/reader/following/:username`. Chapter changes use the author-owned
`/api/books/:bookId/chapters/:chapterNumber` endpoints; deleted chapters and
books are archived rather than physically removed so chapter unlock and
transaction records are retained.

Signed-in reader and author accounts can use the Author Center to create and
manage their own books. Admin and superadmin accounts are intentionally
excluded from authoring.

Contract ID documents are validated and stored privately in PostgreSQL. Only
the owning author and administrators can retrieve them; they are deleted when
the owning account is removed. Email allowlist access is assigned only after
the verification token is confirmed. In development mode, the API returns a
test verification token for local preview; production email delivery must be
configured before launch.

Contract applications are reviewed from Admin Applications. Administrators can
open an applicant's read-only Author Center, review chapters, then select an
exclusive or non-exclusive offer. The selected versioned contract template is
generated on the server and sent to the author for review and signature. The
author signs first; a superadmin then reviews and countersigns from the
awaiting-signature queue. After both parties sign, the author downloads the
immutable signed PDF and requests Complete Book review. A superadmin checks the
publication requirements and chooses the Discover section; a successfully
approved book is featured there for eight hours. Missing requirements are
reported to both parties without requiring signatures again. Rejected
applications leave the active review queue, and the author sees the actual
rejection reason in Author Center. Administrator chapter reads are tracked
uniquely per administrator, while public book opens from Discover and search
are counted individually.

Author Center includes a Ghana-time writing calendar (day rollover at 4:00 PM)
and a daily Gems streak that returns to Day 1 after a missed day. These features
are available independently of contract status.

The supplied contract templates are draft agreements with bracketed legal and
business placeholders. Review and replace those placeholders with approved
company details and jurisdiction-specific legal terms before production use.

The contract center now has separate full Exclusive and Non-Exclusive v3
agreements. Administrators can review version history, save a new inactive
version, activate a version for future offers, and configure the registered
company name, address, and governing jurisdiction. Empty company settings are
rendered as explicit pending-configuration text; do not issue real agreements
until all legal details have been supplied and reviewed.

Author signatures and Administrator countersignatures are separate. The signed
agreement snapshot and final PDF hash are stored on the contract. A fully
executed contract does not publish a Book: a separate Administrator publication
approval checks the signed contract, application, required Book information,
cover, and current 5,000-word publication threshold. The Author Centre's
SIGNED/COMPLETED badge and public availability are driven by backend status.

## Backups and database migrations

The isolated local database was backed up to a PostgreSQL custom-format archive
before migration 014, its archive listing and checksum were verified, and the
archive was restored into a separate staging database where migration 014
completed successfully. Migration 014 was then applied to the isolated local
database. Neon was not accessed or changed. Before starting this version against
any other existing database, take and verify separate schema and data backups,
then test the migration and restore procedure against staging. Never point the
account reset utility or an untested migration at production data.

The API applies Helmet security headers, a general API rate limit, and a
stricter sign-in rate limit. Set a production-specific CORS allowlist and strong
`JWT_SECRET` before deployment.

The account reset utility is manual and read-only unless explicitly invoked
with `--execute`. Never use it against production until source and Neon
database backups have been verified, an isolated staging reset has passed, the
related-data retention plan has been reviewed, and the target database has
been explicitly confirmed. Plan approval alone does not authorize execution.

## Test with curl

Register an author account (change the email and username if testing again):

```sh
curl -X POST http://localhost:5000/api/auth/register -H "Content-Type: application/json" -d "{\"username\":\"demoauthor\",\"email\":\"author@example.com\",\"password\":\"secret123\",\"role\":\"author\"}"
```

Log in and copy the returned `token`:

```sh
curl -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"author@example.com\",\"password\":\"secret123\"}"
```

Use the copied token in the `Authorization` header to create a published book:

```sh
curl -X POST http://localhost:5000/api/books -H "Content-Type: application/json" -H "Authorization: Bearer YOUR_TOKEN" -d "{\"title\":\"My First Novel\",\"synopsis\":\"A new story.\",\"genre\":\"Fantasy\",\"status\":\"published\"}"
```

Public book and chapter endpoints return published content only. New books and
chapters default to `draft`; supply `"status":"published"` to publish them.
