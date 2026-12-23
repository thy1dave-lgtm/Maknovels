# MakNovels Account Reset Plan

Status: approved for the documented record treatment; backups and staging
verification are incomplete, no production target has been confirmed, and no
reset has been executed.

## Protected configuration

- Keep the existing superadmin email allowlist in `adminPolicy.js`.
- Preserve `SUPER_ADMIN_EMAILS` if explicitly configured.
- Never store passwords in configuration.
- Existing superadmin accounts are deleted with all other users.
- A restored or newly registered superadmin must verify email before the
  allowlist assigns the `superadmin` role.

## Backups and staging gates

Before any environment reset:

1. Create a complete source-code backup with checksum.
2. Create and verify a complete Neon database backup.
3. Record the account count and superadmin configuration.
4. Inventory all user-referencing tables and account-related records.
5. Test `account-reset.js` against an isolated staging database.
6. Obtain explicit approval naming the target environment and retention plan.

The reset utility defaults to a read-only inventory. Execution requires
`--execute`, an exact database-name match, the final approval phrase, and source
and database backup files whose SHA-256 checksums match the supplied values.
Production additionally requires a separate exact confirmation naming the
database and a staging proof record tied to that database-backup checksum.
The utility does not run automatically during application startup. Approval
of this plan is not approval to execute against production.

## Record treatment

| Category | Planned treatment |
|---|---|
| User accounts | Delete every reader, author, admin and superadmin account record. |
| Sessions and JWTs | No refresh-token table exists. Account lookup by JWT rejects deleted IDs; JWTs are made unusable even before expiry. |
| Verification and password-reset tokens | Clear verification hashes and add/reuse no password-reset mechanism as reset deletes accounts. |
| Libraries, history, bookmarks, follows | Delete through user foreign-key cascades. |
| Wallets, gems, unlocks and rewards | Delete through user foreign-key cascades. |
| Books and chapters | Preserve records, set author ownership to orphaned (`author_id = NULL`), hide all books, and reset chapter status to draft for review. |
| Covers and uploaded assets | Preserve validated cover files and records; detach owner; do not expose private assets outside public review. |
| Contract identity documents | Store private document bytes in `contract_documents`; delete them with their owner account through a foreign-key cascade. |
| Contract application records | Retain status, book reference, contract type and review dates; clear encrypted personal details and detach deleted account ownership. |
| Signed contract records | Preserve terms and signature audit fields with author ownership detached; review signature-retention obligations before any production reset. |
| Comments, reviews, notifications | Delete personal reader records only where their user foreign keys exist; preserve moderated content only with an explicit archival owner and approved policy. |
| Admin chat | Delete messages through existing user cascade; preserve no personal account identity. |
| Admin contests | Preserve contest records and set `created_by` to NULL. |
| Audit and moderation records | Preserve existing audit records only if they contain no content that must be purged; retain `superadmin` configuration separately. |

The user approved this retention treatment. Before production execution, the
target database and consequences must still be confirmed after complete source
and Neon backups, account/configuration inventory, and isolated staging
verification. The script validates backup-file checksums and reports inventory;
it does not create backups, restore them, or contact Neon to create backups.
