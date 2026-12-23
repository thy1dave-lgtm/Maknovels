# MakNovels implementation checklist

## Completed in this source update

- [x] Preserved the supplied Node.js, Express, PostgreSQL, and existing frontend architecture.
- [x] Preserved the original uploaded ZIP as the pre-edit source backup (`SHA-256: 897d90b598f732e4ffe3230847555a8fb8eaf99a1604cc7d6baf94942d79b40b`).
- [x] Added complete, separate Exclusive and Non-Exclusive contract template files with the requested clauses, shared content standards, and summary.
- [x] Added configurable company legal name, address, and governing-jurisdiction fields; missing values render as pending configuration.
- [x] Added administrator APIs and UI for viewing template versions, saving inactive versions, activating versions, and managing company details.
- [x] Preserved generated contract text and template-version references; added status history and administrative audit records for contract operations.
- [x] Kept Author signing before Administrator countersigning and updated contract status and effective-date text at each signature stage.
- [x] Separated full contract execution from final publication approval, with backend checks and an Administrator review queue.
- [x] Blocked author-controlled book publication through the create/update APIs and kept chapter publishing separate from Book publication.
- [x] Made SIGNED AG eligibility a backend-provided field and added the cover overlay in Author Centre.
- [x] Added Administrator requests for additional application information, including author-visible status and explanation.
- [x] Added focused tests for direct-publication rejection and contract-template contents.
- [x] Ran the project test suite: 27 tests passed.

## Requires environment access or further implementation

- [ ] Create and verify schema and records backups for the actual Neon database. No database credentials were available; no database was accessed or changed.
- [ ] Apply and test migration `012_contract_publication_approval.sql` against a restored staging database before production deployment.
- [ ] Enter and legally review the MakNovels registered company name, registered address, and governing jurisdiction before issuing real contracts.
- [ ] Complete an end-to-end staging test using real PostgreSQL data for applications, signatures, version activation, final publication approval, and notifications.
- [ ] Add an author response/editing flow for applications in `Information Requested`.
- [ ] Implement and verify exclusive-bonus eligibility accounting (including the server-recorded Monthly Attendance Bonus). No bonus or payout processing was added.
- [ ] Verify email delivery, password recovery, identity-review operations, and notification delivery with deployment credentials.
- [ ] Review all existing reader, account, and admin workflows in a deployed staging environment.

Payment gateways, withdrawals, new Gem purchasing, wallet overhaul, and contest participation remain outside this implementation scope as instructed.
