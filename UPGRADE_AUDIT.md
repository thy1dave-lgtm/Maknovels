# MakNovels Upgrade Audit

## Authoritative application

- The root project is authoritative: `server.js`, `package.json`, `app.js`, `styles.css`, and the numbered migration files are the runnable application.
- The `MakNovels/` directory is a duplicate/nested copy. It was not used for source changes.
- The zip archive and root project were preserved in the extracted upgrade folder.

## Existing functionality

- JWT/bcrypt authentication and role middleware.
- Neon/PostgreSQL migration startup.
- Express frontend hosting.
- Author, reader, wallet, Gem check-in, contract, publication, notification, and administrator workflows.
- Existing book, chapter, library, view, and contract data models.
- Existing application, contract, and administrative UI.

## Repaired or added

- Contest records now support draft, scheduled, live, closed, and completed states.
- Added Super Admin-only contest workspace and Judiciary administrator sections.
- Added optimistic contest versioning and amendment history.
- Added public contest details and approved participating-book data.
- Added contest scheduling with restart catch-up and idempotent event records.
- Added 200 structured prompt templates, a structured genre catalog, and an expanded verified Google Fonts catalog.
- Added contest samples, prizes, judging actions, winner declarations, ranking snapshots, revision requests, and deletion requests tables.
- Backend contest entry checks now require live status and an open entry period.
- Contest application decisions remain separate from administrator chapter review records.

## Database status

- No production database credentials or existing Neon database were available.
- No database backup could be created or restored.
- No migrations were executed against a real database.
- Migration `015_complete_contest_management.sql` is prepared and reversible by application; it must be applied to a verified staging database before production.

## Tests

- JavaScript syntax checks passed for the changed backend and route files.
- 32 root-project automated tests passed.
- 0 root-project automated tests failed.
- Database-backed integration tests were not executed because no test database credentials were available.
- Desktop/mobile browser automation was not performed.

## Remaining deployment actions

- Create and restore-test a backup of the existing Neon database.
- Apply migration `015_complete_contest_management.sql` to an isolated staging database.
- Configure real JWT, database, and contract-encryption secrets.
- Legally review and configure company contract details before issuing binding agreements.
- Complete end-to-end staging for contracts, contest publishing, judging, entry, revisions, deletion, and notifications.
